import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { Alarm, SnoozeSession, AlarmTriggerEvent, RepeatDay, RingtoneId } from "@backend/types/alarm";
import { computeNextTrigger, generateAlarmId, getCurrentTimezone } from "@backend/core/scheduler";
import { dbGetAllAlarms, dbSaveAlarm, dbDeleteAlarm } from "@backend/storage/indexedDB";
import { alarmEngine } from "@backend/core/alarmEngine";
import { audioManager } from "@backend/core/audioManager";
import { notificationManager } from "@backend/core/notificationManager";
import { wakeLockManager } from "@backend/core/wakeLockManager";
import { snoozeManager } from "@backend/core/snoozeManager";

// ─── Store shape ─────────────────────────────────────────────────────────────

export interface AlarmStoreState {
  alarms: Alarm[];
  currentTime: Date;
  ringingAlarm: Alarm | null;
  snoozeSession: SnoozeSession | null;
  editingMode: boolean;
  inputDigits: string;
  isPM: boolean;
  isListOpen: boolean;
  isInitialized: boolean;
  activeSheet: "none" | "list" | "repeat" | "snooze" | "sound" | "intelligence";
  invalidInputTrigger: number;
  notificationPermission: NotificationPermission;

  initialize: () => Promise<void>;
  addAlarm: (hour24: number, minute: number, isPM: boolean, label?: string, repeatDays?: RepeatDay[], ringtoneId?: RingtoneId) => Promise<void>;
  removeAlarm: (id: string) => Promise<void>;
  toggleAlarm: (id: string) => Promise<void>;
  stopRinging: () => Promise<void>;
  snoozeRinging: () => Promise<void>;
  handleDigit: (digit: string) => void;
  handleOperator: (op: string) => void;
  setActiveSheet: (sheet: "none" | "list" | "repeat" | "snooze" | "sound" | "intelligence") => void;
  requestNotificationPermission: () => Promise<void>;
}

// ─── Store ───────────────────────────────────────────────────────────────────

export const useAlarmStore = create<AlarmStoreState>()(
  subscribeWithSelector((set, get) => ({
    alarms: [],
    currentTime: new Date(),
    ringingAlarm: null,
    snoozeSession: null,
    editingMode: false,
    inputDigits: "",
    isPM: new Date().getHours() >= 12,
    isListOpen: false,
    activeSheet: "none",
    invalidInputTrigger: 0,
    isInitialized: false,
    notificationPermission: "default",

    initialize: async () => {
      if (get().isInitialized) return;

      const alarms = await dbGetAllAlarms();
      const now = new Date();

      // Recompute stale nextTriggerTime values
      const refreshed: Alarm[] = await Promise.all(
        alarms.map(async (alarm) => {
          if (!alarm.enabled) return alarm;
          const next = computeNextTrigger(alarm, now);
          if (next !== alarm.nextTriggerTime) {
            const updated = { ...alarm, nextTriggerTime: next, updatedAt: Date.now() };
            await dbSaveAlarm(updated);
            return updated;
          }
          return alarm;
        })
      );

      await snoozeManager.init();

      const permResult = await notificationManager.requestPermission();
      const permission: NotificationPermission = permResult ? "granted" : (typeof Notification !== "undefined" ? Notification.permission : "denied");

      alarmEngine.onTick((now) => set({ currentTime: now }));

      alarmEngine.onTrigger((event: AlarmTriggerEvent) => {
        set((state) => ({
          ringingAlarm: event.alarm,
          alarms: state.alarms.map(a => a.id === event.alarm.id ? event.alarm : a),
        }));
      });

      alarmEngine.setAlarms(refreshed);
      alarmEngine.start();

      set({ alarms: refreshed, isInitialized: true, notificationPermission: permission, currentTime: now });
    },

    addAlarm: async (hour24, minute, _isPM, label = "Alarm", repeatDays = [], ringtoneId = "default") => {
      const now = Date.now();
      const alarm: Alarm = {
        id: generateAlarmId(),
        hour: hour24,
        minute,
        label,
        repeatDays,
        enabled: true,
        ringtoneId,
        snoozeEnabled: true,
        snoozeDurationMinutes: 9,
        createdAt: now,
        updatedAt: now,
        lastTriggeredAt: null,
        nextTriggerTime: computeNextTrigger({ hour: hour24, minute, repeatDays } as Alarm),
        timezone: getCurrentTimezone(),
      };
      await dbSaveAlarm(alarm);
      const alarms = [...get().alarms, alarm];
      alarmEngine.setAlarms(alarms);
      set({ alarms, editingMode: false, inputDigits: "" });
    },

    removeAlarm: async (id) => {
      await dbDeleteAlarm(id);
      await snoozeManager.clearSnooze(id);
      const alarms = get().alarms.filter(a => a.id !== id);
      alarmEngine.setAlarms(alarms);
      if (get().ringingAlarm?.id === id) {
        audioManager.stop();
        wakeLockManager.release();
        notificationManager.dismiss(id);
        set({ ringingAlarm: null });
      }
      set({ alarms });
    },

    toggleAlarm: async (id) => {
      const alarm = get().alarms.find(a => a.id === id);
      if (!alarm) return;
      const updated: Alarm = {
        ...alarm,
        enabled: !alarm.enabled,
        nextTriggerTime: !alarm.enabled ? computeNextTrigger(alarm) : null,
        updatedAt: Date.now(),
      };
      await dbSaveAlarm(updated);
      const alarms = get().alarms.map(a => a.id === id ? updated : a);
      alarmEngine.setAlarms(alarms);
      set({ alarms });
    },

    stopRinging: async () => {
      const { ringingAlarm } = get();
      if (!ringingAlarm) return;
      audioManager.stop();
      notificationManager.dismiss(ringingAlarm.id);
      wakeLockManager.release();
      await snoozeManager.clearSnooze(ringingAlarm.id);

      if (ringingAlarm.repeatDays.length === 0) {
        const updated: Alarm = { ...ringingAlarm, enabled: false, updatedAt: Date.now() };
        await dbSaveAlarm(updated);
        const alarms = get().alarms.map(a => a.id === ringingAlarm.id ? updated : a);
        alarmEngine.setAlarms(alarms);
        set({ alarms, ringingAlarm: null, snoozeSession: null });
      } else {
        set({ ringingAlarm: null, snoozeSession: null });
      }
    },

    snoozeRinging: async () => {
      const { ringingAlarm } = get();
      if (!ringingAlarm) return;
      audioManager.stop();
      notificationManager.dismiss(ringingAlarm.id);
      const session = await snoozeManager.snooze(ringingAlarm);
      if (!session) { await get().stopRinging(); return; }
      set({ ringingAlarm: null, snoozeSession: session });
    },

    handleDigit: (digit) => {
      const { editingMode, inputDigits, currentTime } = get();
      if (!editingMode) {
        if (digit === ".") return; // ignore . if not editing
        const firstDigit = parseInt(digit) > 1 ? "0" + digit : digit;
        set({ editingMode: true, inputDigits: firstDigit, isPM: currentTime.getHours() >= 12 });
        return;
      }
      if (digit === ".") return; // . is a dummy button in this UI
      if (inputDigits.length < 4) {
        set({ inputDigits: inputDigits + digit });
      } else {
        set({ invalidInputTrigger: get().invalidInputTrigger + 1 });
      }
    },

    handleOperator: (op) => {
      const state = get();
      if (state.ringingAlarm) { get().stopRinging(); return; }

      switch (op) {
        case "AC":
          set({ editingMode: false, inputDigits: "" });
          break;
        case "+/-":
          if (state.editingMode) set({ isPM: !state.isPM });
          // If not editing, maybe show intelligence?
          else set({ activeSheet: "intelligence" });
          break;
        case "%":
          set({ activeSheet: "repeat" });
          break;
        case "÷":
          set({ activeSheet: "snooze" });
          break;
        case "×":
          if (state.editingMode && state.inputDigits.length > 0) {
            const newDigits = state.inputDigits.slice(0, -1);
            if (newDigits.length === 0) set({ editingMode: false, inputDigits: "" });
            else set({ inputDigits: newDigits });
          }
          break;
        case "-": {
          // Disable/pause the next upcoming alarm or the most recently added
          const active = state.alarms.filter(a => a.enabled);
          if (active.length > 0) {
            get().toggleAlarm(active[active.length - 1].id);
          }
          break;
        }
        case "+":
          set({ editingMode: true, inputDigits: "", isPM: new Date().getHours() >= 12 });
          break;
        case "=": {
          if (!state.editingMode || !state.inputDigits) {
            // If not editing, = could open the alarm list
            set({ activeSheet: "list" });
            break;
          }
          const parsed = parseDigitsToTime(state.inputDigits, state.isPM);
          if (parsed) {
            get().addAlarm(parsed.hour24, parsed.minute, state.isPM);
          } else {
            set({ invalidInputTrigger: state.invalidInputTrigger + 1 });
          }
          break;
        }
        default: break;
      }
    },

    setActiveSheet: (sheet) => set({ activeSheet: sheet }),

    requestNotificationPermission: async () => {
      const granted = await notificationManager.requestPermission();
      set({ notificationPermission: granted ? "granted" : "denied" });
    },
  }))
);

// ─── Helper ───────────────────────────────────────────────────────────────────

function parseDigitsToTime(digits: string, isPM: boolean): { hour24: number; minute: number } | null {
  if (!digits) return null;
  let hrs = 0, mins = 0;

  if (digits.length <= 2)      { hrs = parseInt(digits, 10); mins = 0; }
  else if (digits.length === 3) { hrs = parseInt(digits.slice(0, 1), 10); mins = parseInt(digits.slice(1, 3), 10); }
  else                          { hrs = parseInt(digits.slice(0, 2), 10); mins = parseInt(digits.slice(2, 4), 10); }

  if (hrs > 12) hrs = 12;
  if (hrs === 0) hrs = 12;
  if (mins > 59) mins = 59;

  let hour24 = hrs;
  if (isPM && hrs < 12) hour24 += 12;
  if (!isPM && hrs === 12) hour24 = 0;

  return { hour24, minute: mins };
}
