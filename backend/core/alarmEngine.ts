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
// An alarm missed while the computer slept still rings if it is at most this
// late. Older than that, ringing would only be confusing, so it is skipped.
const MISSED_ALARM_WINDOW_MS = 60 * 60 * 1000;

export class AlarmEngine {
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

    for (const session of snoozeManager.checkFiringSnoozeSessions(now)) {
      const alarm = this.alarms.find(a => a.id === session.alarmId);
      if (alarm) this._triggerAlarm(alarm, now);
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
    // Keep the engine's own copy current. Without this a repeating alarm would
    // keep its old "next time" and never ring again until the page reloaded.
    this.alarms = this.alarms.map(a => (a.id === alarm.id ? updatedAlarm : a));
    dbSaveAlarm(updatedAlarm).catch(console.error);
    this.triggerCallbacks.forEach(cb => cb({ alarm: updatedAlarm, triggeredAt: now.getTime() }));
  }

  private _handleWakeFromSleep(now: Date): void {
    const nowMs = now.getTime();
    for (const alarm of [...this.alarms]) {
      if (!alarm.enabled || !alarm.nextTriggerTime) continue;
      const due = alarm.nextTriggerTime < nowMs;
      const notYetRung = alarm.lastTriggeredAt === null || alarm.nextTriggerTime > alarm.lastTriggeredAt;
      if (!due || !notYetRung || alreadyFiredThisMinute(alarm, now)) continue;

      if (nowMs - alarm.nextTriggerTime <= MISSED_ALARM_WINDOW_MS) {
        console.info(`[AlarmEngine] Missed alarm recovery: ${alarm.label}`);
        this._triggerAlarm(alarm, now);
      } else {
        // Too old to ring. Mark it handled and work out its next real time.
        const skipped: Alarm = {
          ...alarm,
          lastTriggeredAt: alarm.nextTriggerTime,
          nextTriggerTime: computeNextTrigger({ ...alarm, lastTriggeredAt: alarm.nextTriggerTime }, now),
          updatedAt: nowMs,
        };
        this.alarms = this.alarms.map(a => (a.id === alarm.id ? skipped : a));
        dbSaveAlarm(skipped).catch(console.error);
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
