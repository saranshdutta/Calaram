import type { Alarm, RepeatDay, RingtoneId } from "../types/alarm";
import { computeNextTrigger, generateAlarmId, getCurrentTimezone } from "./scheduler";

export interface NewAlarmInput {
  hour: number;   // 0-23
  minute: number; // 0-59
  label?: string;
  repeatDays?: RepeatDay[];
  ringtoneId?: RingtoneId;
  snoozeDurationMinutes?: number;
}

/** Build a complete, enabled alarm with its first ring time worked out. */
export function createAlarm(input: NewAlarmInput, now: Date = new Date(), id: string = generateAlarmId()): Alarm {
  const alarm: Alarm = {
    id,
    hour: input.hour,
    minute: input.minute,
    label: input.label ?? "Alarm",
    repeatDays: input.repeatDays ?? [],
    enabled: true,
    ringtoneId: input.ringtoneId ?? "default",
    snoozeEnabled: true,
    snoozeDurationMinutes: input.snoozeDurationMinutes ?? 9,
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
    lastTriggeredAt: null,
    nextTriggerTime: null,
    timezone: getCurrentTimezone(),
  };
  return { ...alarm, nextTriggerTime: computeNextTrigger(alarm, now) };
}

/**
 * Turn an alarm on. A one-time alarm that already rang starts fresh, so
 * switching it back on rings it at its next time (tomorrow if today has passed).
 */
export function enableAlarm(alarm: Alarm, now: Date = new Date()): Alarm {
  const fresh = alarm.repeatDays.length === 0 ? { ...alarm, lastTriggeredAt: null } : alarm;
  return {
    ...fresh,
    enabled: true,
    nextTriggerTime: computeNextTrigger(fresh, now),
    updatedAt: now.getTime(),
  };
}

export function disableAlarm(alarm: Alarm, now: Date = new Date()): Alarm {
  return { ...alarm, enabled: false, nextTriggerTime: null, updatedAt: now.getTime() };
}

export type AlarmPatch = Partial<
  Pick<Alarm, "hour" | "minute" | "label" | "repeatDays" | "ringtoneId" | "snoozeDurationMinutes" | "snoozeEnabled">
>;

/** Change some settings. If the schedule changed, the next ring time is worked out again. */
export function patchAlarm(alarm: Alarm, patch: AlarmPatch, now: Date = new Date()): Alarm {
  const merged: Alarm = { ...alarm, ...patch, updatedAt: now.getTime() };
  const scheduleChanged =
    merged.hour !== alarm.hour ||
    merged.minute !== alarm.minute ||
    merged.repeatDays.length !== alarm.repeatDays.length ||
    merged.repeatDays.some(d => !alarm.repeatDays.includes(d));
  if (!scheduleChanged || !merged.enabled) return merged;
  const fresh = merged.repeatDays.length === 0 ? { ...merged, lastTriggeredAt: null } : merged;
  return { ...fresh, nextTriggerTime: computeNextTrigger(fresh, now) };
}

/**
 * The alarm the screen is "about": the most recently added alarm that is on,
 * or the most recent one if all are off. The display, the `-` key and the
 * repeat / snooze / sound sheets all use this same choice.
 */
export function pickActiveAlarm(alarms: Alarm[]): Alarm | null {
  for (let i = alarms.length - 1; i >= 0; i--) if (alarms[i].enabled) return alarms[i];
  return alarms.length > 0 ? alarms[alarms.length - 1] : null;
}
