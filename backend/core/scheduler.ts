import type { Alarm, RepeatDay } from "../types/alarm";

/** How late (ms) the engine may be and still ring an alarm as "on time". */
export const FIRE_GRACE_MS = 30_000;

/**
 * Compute the next UTC timestamp (ms) when this alarm should fire.
 * Returns null if the alarm is a one-time alarm that has already passed.
 */
export function computeNextTrigger(alarm: Alarm, from: Date = new Date()): number | null {
  const { hour, minute, repeatDays } = alarm;

  // Build a candidate date at today's alarm time
  const candidate = new Date(from);
  candidate.setSeconds(0, 0);
  candidate.setHours(hour, minute, 0, 0);

  if (repeatDays.length === 0) {
    // One-time alarm: use candidate if it's in the future, else null
    if (candidate.getTime() > from.getTime()) {
      return candidate.getTime();
    }
    // Try tomorrow for one-time alarms that haven't triggered yet.
    // (`== null` also covers alarms built without the field.)
    if (alarm.lastTriggeredAt == null) {
      candidate.setDate(candidate.getDate() + 1);
      return candidate.getTime();
    }
    return null; // Already fired, no recurrence
  }

  // Recurring: find the soonest matching weekday
  for (let dayOffset = 0; dayOffset < 8; dayOffset++) {
    const check = new Date(from);
    check.setSeconds(0, 0);
    check.setDate(from.getDate() + dayOffset);
    check.setHours(hour, minute, 0, 0);

    const weekday = check.getDay() as RepeatDay;
    if (repeatDays.includes(weekday) && check.getTime() > from.getTime()) {
      return check.getTime();
    }
  }

  return null;
}

/**
 * Returns true if an alarm should ring right now: its time has arrived, and it
 * is not more than FIRE_GRACE_MS late (timer drift). Never early. Alarms that
 * are later than that are handled by the engine's wake-from-sleep recovery.
 */
export function shouldFire(alarm: Alarm, now: Date): boolean {
  if (!alarm.enabled || !alarm.nextTriggerTime) return false;
  const late = now.getTime() - alarm.nextTriggerTime;
  return late >= 0 && late <= FIRE_GRACE_MS;
}

/**
 * Guard: has this alarm already been triggered this minute?
 */
export function alreadyFiredThisMinute(alarm: Alarm, now: Date): boolean {
  if (!alarm.lastTriggeredAt) return false;
  const last = new Date(alarm.lastTriggeredAt);
  return (
    last.getFullYear() === now.getFullYear() &&
    last.getMonth() === now.getMonth() &&
    last.getDate() === now.getDate() &&
    last.getHours() === now.getHours() &&
    last.getMinutes() === now.getMinutes()
  );
}

/**
 * Format a 24h hour+minute into a 12h display string.
 */
export function formatTime12h(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${minute.toString().padStart(2, "0")} ${period}`;
}

/**
 * Move a time of day by some minutes, wrapping around midnight.
 * shiftTime(0, 10, -15) -> { hour: 23, minute: 55 }
 */
export function shiftTime(hour: number, minute: number, deltaMinutes: number): { hour: number; minute: number } {
  const DAY = 24 * 60;
  const total = (((hour * 60 + minute + deltaMinutes) % DAY) + DAY) % DAY;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

/**
 * Safely get the current IANA timezone string.
 */
export function getCurrentTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/**
 * Generate a unique alarm ID.
 */
export function generateAlarmId(): string {
  return `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
