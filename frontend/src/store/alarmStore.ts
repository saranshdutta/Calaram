import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { Alarm, SnoozeSession, AlarmTriggerEvent, RepeatDay, RingtoneId } from "@backend/types/alarm";
import { computeNextTrigger } from "@backend/core/scheduler";
import { createAlarm, disableAlarm, enableAlarm, patchAlarm, pickActiveAlarm, type AlarmPatch } from "@backend/core/alarmModel";
import { parseDigitsToTime } from "@backend/core/timeInput";
import { wakeHistory } from "@backend/core/wakeHistory";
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
  addAlarm: (hour24: number, minute: number, label?: string, repeatDays?: RepeatDay[], ringtoneId?: RingtoneId) => Promise<void>;
  removeAlarm: (id: string) => Promise<void>;
  toggleAlarm: (id: string) => Promise<void>;
  /** Change settings of one alarm (time, repeat days, sound, snooze) and save it. */
  updateAlarm: (id: string, patch: AlarmPatch) => Promise<void>;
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
        wakeHistory.recordRing(event.alarm, event.triggeredAt).catch(console.error);
        set((state) => ({
          ringingAlarm: event.alarm,
          alarms: state.alarms.map(a => a.id === event.alarm.id ? event.alarm : a),
        }));
      });

      alarmEngine.setAlarms(refreshed);
      alarmEngine.start();

      set({ alarms: refreshed, isInitialized: true, notificationPermission: permission, currentTime: now });
    },

    addAlarm: async (hour24, minute, label, repeatDays, ringtoneId) => {
      const alarm = createAlarm({ hour: hour24, minute, label, repeatDays, ringtoneId });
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
      const updated = alarm.enabled ? disableAlarm(alarm) : enableAlarm(alarm);
      await dbSaveAlarm(updated);
      const alarms = get().alarms.map(a => a.id === id ? updated : a);
      alarmEngine.setAlarms(alarms);
      set({ alarms });
    },

    updateAlarm: async (id, patch) => {
      const alarm = get().alarms.find(a => a.id === id);
      if (!alarm) return;
      const updated = patchAlarm(alarm, patch);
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
      await wakeHistory.recordStop(ringingAlarm.id, Date.now());

      if (ringingAlarm.repeatDays.length === 0) {
        const updated = disableAlarm(ringingAlarm);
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
      await wakeHistory.recordSnooze(ringingAlarm.id);
      set({ ringingAlarm: null, snoozeSession: session });
    },

    handleDigit: (digit) => {
      const { editingMode, inputDigits, currentTime } = get();
      if (digit === ".") {
        // The "." key is the sound picker: it is not used for typing times.
        if (!editingMode) set({ activeSheet: "sound" });
        return;
      }
      if (!editingMode) {
        const firstDigit = parseInt(digit) > 1 ? "0" + digit : digit;
        set({ editingMode: true, inputDigits: firstDigit, isPM: currentTime.getHours() >= 12 });
        return;
      }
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
          // Switch off the alarm shown on the display (the most recent one that is on).
          const active = pickActiveAlarm(state.alarms);
          if (active?.enabled) get().toggleAlarm(active.id);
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
            get().addAlarm(parsed.hour24, parsed.minute);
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
