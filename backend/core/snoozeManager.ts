import type { Alarm, SnoozeSession } from "../types/alarm";
import { dbSaveSnooze, dbDeleteSnooze, dbGetAllSnoozeSessions, dbSaveAlarm } from "../storage/indexedDB";
import { computeNextTrigger } from "./scheduler";

const MAX_SNOOZE_CYCLES = 5;

class SnoozeManager {
  private activeSessions = new Map<string, SnoozeSession>();
  // Sessions that already rang, so each snooze rings exactly once.
  private fired = new Set<string>();

  private key(s: SnoozeSession): string {
    return `${s.alarmId}:${s.triggersAt}`;
  }

  async init(): Promise<void> {
    const sessions = await dbGetAllSnoozeSessions();
    for (const s of sessions) {
      this.activeSessions.set(s.alarmId, s);
    }
  }

  async snooze(alarm: Alarm): Promise<SnoozeSession | null> {
    const existing = this.activeSessions.get(alarm.id);
    const snoozeCount = (existing?.snoozeCount ?? 0) + 1;

    if (snoozeCount > MAX_SNOOZE_CYCLES) {
      console.warn("[SnoozeManager] Max snooze cycles reached for", alarm.id);
      await this.clearSnooze(alarm.id);
      return null;
    }

    const triggersAt = Date.now() + alarm.snoozeDurationMinutes * 60 * 1000;
    const session: SnoozeSession = { alarmId: alarm.id, triggersAt, snoozeCount };

    this.activeSessions.set(alarm.id, session);
    await dbSaveSnooze(session);
    return session;
  }

  async clearSnooze(alarmId: string): Promise<void> {
    const session = this.activeSessions.get(alarmId);
    if (session) this.fired.delete(this.key(session));
    this.activeSessions.delete(alarmId);
    await dbDeleteSnooze(alarmId);
  }

  getSnoozeSession(alarmId: string): SnoozeSession | undefined {
    return this.activeSessions.get(alarmId);
  }

  getAllActiveSessions(): SnoozeSession[] {
    return Array.from(this.activeSessions.values());
  }

  /**
   * Snoozes that are over. Each one is returned once: a snooze is never early,
   * and if the check runs late (computer asleep) it still rings.
   */
  checkFiringSnoozeSessions(now: Date): SnoozeSession[] {
    const firing: SnoozeSession[] = [];
    const nowMs = now.getTime();
    for (const session of this.activeSessions.values()) {
      if (session.triggersAt > nowMs) continue;
      const k = this.key(session);
      if (this.fired.has(k)) continue;
      this.fired.add(k);
      firing.push(session);
    }
    return firing;
  }

  async postSnoozeCleanup(alarm: Alarm): Promise<Alarm> {
    await this.clearSnooze(alarm.id);
    const now = new Date();
    const nextTrigger = computeNextTrigger(
      { ...alarm, lastTriggeredAt: now.getTime() },
      new Date(now.getTime() + 60_000)
    );
    const updated: Alarm = {
      ...alarm,
      lastTriggeredAt: now.getTime(),
      nextTriggerTime: nextTrigger,
      updatedAt: now.getTime(),
    };
    await dbSaveAlarm(updated);
    return updated;
  }
}

export const snoozeManager = new SnoozeManager();
