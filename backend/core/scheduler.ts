import type { Alarm, RepeatDay } from "../types/alarm";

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
    // Try tomorrow for one-time alarms that haven't triggered yet
    if (alarm.lastTriggeredAt === null) {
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
 * Returns true if an alarm should fire right now (within the current minute).
 */
export function shouldFire(alarm: Alarm, now: Date): boolean {
  if (!alarm.enabled || !alarm.nextTriggerTime) return false;
  const diff = alarm.nextTriggerTime - now.getTime();
  // Fire if within 30 seconds window (handles drift / sleep recovery)
  return diff <= 30_000 && diff >= -30_000;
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
