import type { Alarm, WakeEvent } from "../types/alarm";
import { dbGetWakeEvents, dbSaveWakeEvent } from "../storage/indexedDB";

/**
 * Records what happens each time an alarm rings: when it rang, how many times
 * it was snoozed and when it was finally stopped. The sleep insights are
 * computed from these records, so nothing on that screen is made up.
 */
class WakeHistory {
  // Ring sequences that are still going (ringing or snoozed), by alarm id.
  private open = new Map<string, WakeEvent>();

  /** The alarm rang. A ring after a snooze continues the same sequence. */
  async recordRing(alarm: Alarm, at: number): Promise<void> {
    if (this.open.has(alarm.id)) return;
    const event: WakeEvent = {
      id: `wake-${at}-${alarm.id}`,
      alarmId: alarm.id,
      label: alarm.label,
      scheduledHour: alarm.hour,
      scheduledMinute: alarm.minute,
      firedAt: at,
      resolvedAt: null,
      snoozeCount: 0,
    };
    this.open.set(alarm.id, event);
    await dbSaveWakeEvent({ ...event });
  }

  async recordSnooze(alarmId: string): Promise<void> {
    const event = this.open.get(alarmId);
    if (!event) return;
    event.snoozeCount += 1;
    await dbSaveWakeEvent({ ...event });
  }

  async recordStop(alarmId: string, at: number): Promise<void> {
    const event = this.open.get(alarmId);
    if (!event) return;
    event.resolvedAt = at;
    this.open.delete(alarmId);
    await dbSaveWakeEvent({ ...event });
  }

  load(sinceMs = 0): Promise<WakeEvent[]> {
    return dbGetWakeEvents(sinceMs);
  }
}

export const wakeHistory = new WakeHistory();
export type { WakeHistory };
