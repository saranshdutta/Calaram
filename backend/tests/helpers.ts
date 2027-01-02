import type { Alarm } from "../types/alarm";

/** A complete alarm so each test only states what it cares about. */
export function makeAlarm(over: Partial<Alarm> = {}): Alarm {
  return {
    id: "a1",
    hour: 7,
    minute: 0,
    label: "Alarm",
    repeatDays: [],
    enabled: true,
    ringtoneId: "default",
    snoozeEnabled: true,
    snoozeDurationMinutes: 9,
    createdAt: 0,
    updatedAt: 0,
    lastTriggeredAt: null,
    nextTriggerTime: null,
    timezone: "UTC",
    ...over,
  };
}

/** Local-time date, so tests do not depend on the machine's time zone. */
export const at = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) =>
  new Date(y, mo - 1, d, h, mi, s, 0);
