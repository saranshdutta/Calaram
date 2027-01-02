// Alarm Data Model — the canonical type used across all layers
export type RepeatDay = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export type RingtoneId = "default" | "digital" | "gentle" | "pulse";

export interface Alarm {
  id: string;
  hour: number;           // 0-23 (always stored in 24h)
  minute: number;         // 0-59
  label: string;
  repeatDays: RepeatDay[]; // empty = one-time alarm
  enabled: boolean;
  ringtoneId: RingtoneId;
  snoozeEnabled: boolean;
  snoozeDurationMinutes: number;
  createdAt: number;      // Unix ms (UTC)
  updatedAt: number;
  lastTriggeredAt: number | null;
  nextTriggerTime: number | null; // pre-computed UTC ms
  timezone: string;       // IANA tz string at time of creation
}

export interface SnoozeSession {
  alarmId: string;
  triggersAt: number;     // UTC ms
  snoozeCount: number;
}

export type AlarmTriggerEvent = {
  alarm: Alarm;
  triggeredAt: number;
};

/** One ring sequence: from the first ring until the user stops the alarm. */
export interface WakeEvent {
  id: string;
  alarmId: string;
  label: string;
  scheduledHour: number;
  scheduledMinute: number;
  firedAt: number;            // Unix ms: when the alarm first rang
  resolvedAt: number | null;  // Unix ms: when the user stopped it (null = still ringing or the page closed)
  snoozeCount: number;        // snoozes pressed before stopping
}
