import type { Alarm, AlarmTriggerEvent } from "../types/alarm";
import { shouldFire, alreadyFiredThisMinute, computeNextTrigger } from "./scheduler";
import { audioManager } from "./audioManager";
import { notificationManager } from "./notificationManager";
import { wakeLockManager } from "./wakeLockManager";
import { snoozeManager } from "./snoozeManager";
import { dbSaveAlarm } from "../storage/indexedDB";

type TickCallback = (now: Date) => void;
type TriggerCallback = (event: AlarmTriggerEvent) => void;

const TICK_INTERVAL_MS = 1000;
const SLEEP_DETECT_THRESHOLD_MS = 5000;

class AlarmEngine {
  private alarms: Alarm[] = [];
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private lastTickTime: number = Date.now();
  private tickCallbacks: Set<TickCallback> = new Set();
  private triggerCallbacks: Set<TriggerCallback> = new Set();
  private firedThisMinute = new Set<string>();
  private visibilityHandler: (() => void) | null = null;
  private running = false;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTickTime = Date.now();
    this.tickInterval = setInterval(() => this._tick(), TICK_INTERVAL_MS);

    if (typeof document !== "undefined") {
      this.visibilityHandler = () => {
        if (!document.hidden) {
          this._detectSleepWake();
          this._tick();
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }
  }

  stop(): void {
    if (this.tickInterval) { clearInterval(this.tickInterval); this.tickInterval = null; }
    if (this.visibilityHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    this.running = false;
  }

  setAlarms(alarms: Alarm[]): void {
    this.alarms = alarms;
    this.firedThisMinute.clear();
  }

  onTick(cb: TickCallback): () => void {
    this.tickCallbacks.add(cb);
    return () => this.tickCallbacks.delete(cb);
  }

  onTrigger(cb: TriggerCallback): () => void {
    this.triggerCallbacks.add(cb);
    return () => this.triggerCallbacks.delete(cb);
  }

  private _tick(): void {
    const now = new Date();
    const nowMs = now.getTime();
    const gap = nowMs - this.lastTickTime;
    if (gap > SLEEP_DETECT_THRESHOLD_MS) this._handleWakeFromSleep(now);
    this.lastTickTime = nowMs;

    if (now.getSeconds() === 0) this.firedThisMinute.clear();

    this.tickCallbacks.forEach(cb => cb(now));

    for (const alarm of this.alarms) {
      if (!alarm.enabled) continue;
      if (this.firedThisMinute.has(alarm.id)) continue;
      if (alreadyFiredThisMinute(alarm, now)) continue;
      if (shouldFire(alarm, now)) this._triggerAlarm(alarm, now);
    }

    const firingSnoozeSessions = snoozeManager.checkFiringSnoozeSessions(now);
    for (const session of firingSnoozeSessions) {
      if (this.firedThisMinute.has(`snooze-${session.alarmId}`)) continue;
      const alarm = this.alarms.find(a => a.id === session.alarmId);
      if (alarm) {
        this.firedThisMinute.add(`snooze-${session.alarmId}`);
        this._triggerAlarm(alarm, now);
      }
    }
  }

  private _triggerAlarm(alarm: Alarm, now: Date): void {
    this.firedThisMinute.add(alarm.id);
    audioManager.play(alarm.ringtoneId);
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([500, 300, 500, 300, 500]);
    }
    notificationManager.show(
      alarm.id,
      `⏰ ${alarm.label || "Alarm"}`,
      `It's ${formatHM(alarm.hour, alarm.minute)} — time to wake up!`
    );
    wakeLockManager.acquire();

    const updatedAlarm: Alarm = {
      ...alarm,
      lastTriggeredAt: now.getTime(),
      nextTriggerTime: computeNextTrigger(
        { ...alarm, lastTriggeredAt: now.getTime() },
        new Date(now.getTime() + 70_000)
      ),
      updatedAt: now.getTime(),
    };
    dbSaveAlarm(updatedAlarm).catch(console.error);
    this.triggerCallbacks.forEach(cb => cb({ alarm: updatedAlarm, triggeredAt: now.getTime() }));
  }

  private _handleWakeFromSleep(now: Date): void {
    for (const alarm of this.alarms) {
      if (!alarm.enabled || !alarm.nextTriggerTime) continue;
      const missed = alarm.nextTriggerTime < now.getTime() &&
        (alarm.lastTriggeredAt === null || alarm.nextTriggerTime > alarm.lastTriggeredAt);
      if (missed && !alreadyFiredThisMinute(alarm, now)) {
        console.info(`[AlarmEngine] Missed alarm recovery: ${alarm.label}`);
        this._triggerAlarm(alarm, now);
      }
    }
  }

  private _detectSleepWake(): void {
    const now = Date.now();
    const gap = now - this.lastTickTime;
    if (gap > SLEEP_DETECT_THRESHOLD_MS) {
      console.info(`[AlarmEngine] Sleep detected (gap: ${Math.round(gap / 1000)}s)`);
      this._handleWakeFromSleep(new Date(now));
    }
    this.lastTickTime = now;
  }
}

function formatHM(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${minute.toString().padStart(2, "0")} ${period}`;
}

export const alarmEngine = new AlarmEngine();
