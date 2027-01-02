import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { at, makeAlarm } from "./helpers";

vi.mock("../storage/indexedDB", () => ({
  dbSaveAlarm: vi.fn().mockResolvedValue(undefined),
  dbSaveSnooze: vi.fn().mockResolvedValue(undefined),
  dbDeleteSnooze: vi.fn().mockResolvedValue(undefined),
  dbGetAllSnoozeSessions: vi.fn().mockResolvedValue([]),
}));

import * as db from "../storage/indexedDB";
import { snoozeManager } from "../core/snoozeManager";

const NOW = at(2027, 1, 5, 7, 0, 0);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  for (const s of snoozeManager.getAllActiveSessions()) await snoozeManager.clearSnooze(s.alarmId);
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

describe("snooze", () => {
  it("rings again after the alarm's snooze length", async () => {
    const session = await snoozeManager.snooze(makeAlarm({ snoozeDurationMinutes: 9 }));
    expect(session?.triggersAt).toBe(NOW.getTime() + 9 * 60_000);
    expect(session?.snoozeCount).toBe(1);
    expect(db.dbSaveSnooze).toHaveBeenCalledOnce();
  });

  it("counts repeated snoozes", async () => {
    const alarm = makeAlarm();
    await snoozeManager.snooze(alarm);
    const second = await snoozeManager.snooze(alarm);
    expect(second?.snoozeCount).toBe(2);
  });

  it("gives up after 5 snoozes and clears the session", async () => {
    const alarm = makeAlarm();
    for (let i = 0; i < 5; i++) expect(await snoozeManager.snooze(alarm)).not.toBeNull();
    expect(await snoozeManager.snooze(alarm)).toBeNull();
    expect(snoozeManager.getSnoozeSession(alarm.id)).toBeUndefined();
  });

  it("keeps snoozes of different alarms apart", async () => {
    await snoozeManager.snooze(makeAlarm({ id: "a" }));
    await snoozeManager.snooze(makeAlarm({ id: "b" }));
    await snoozeManager.snooze(makeAlarm({ id: "b" }));
    expect(snoozeManager.getSnoozeSession("a")?.snoozeCount).toBe(1);
    expect(snoozeManager.getSnoozeSession("b")?.snoozeCount).toBe(2);
  });

  it("restores saved sessions on start-up", async () => {
    vi.mocked(db.dbGetAllSnoozeSessions).mockResolvedValueOnce([
      { alarmId: "restored", triggersAt: NOW.getTime() + 1000, snoozeCount: 2 },
    ]);
    await snoozeManager.init();
    expect(snoozeManager.getSnoozeSession("restored")?.snoozeCount).toBe(2);
  });
});

describe("checkFiringSnoozeSessions", () => {
  it("does not fire before the snooze is over", async () => {
    await snoozeManager.snooze(makeAlarm({ snoozeDurationMinutes: 9 }));
    const due = NOW.getTime() + 9 * 60_000;
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(due - 20_000))).toHaveLength(0);
  });

  it("fires once it is over, and only once", async () => {
    await snoozeManager.snooze(makeAlarm({ snoozeDurationMinutes: 9 }));
    const due = NOW.getTime() + 9 * 60_000;
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(due))).toHaveLength(1);
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(due + 1_000))).toHaveLength(0);
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(due + 40_000))).toHaveLength(0);
  });

  it("still fires if the check runs late (computer was asleep)", async () => {
    await snoozeManager.snooze(makeAlarm({ snoozeDurationMinutes: 5 }));
    const late = NOW.getTime() + 20 * 60_000;
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(late))).toHaveLength(1);
  });

  it("fires again after a second snooze", async () => {
    const alarm = makeAlarm({ snoozeDurationMinutes: 5 });
    await snoozeManager.snooze(alarm);
    const first = NOW.getTime() + 5 * 60_000;
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(first))).toHaveLength(1);
    vi.setSystemTime(first);
    await snoozeManager.snooze(alarm);
    expect(snoozeManager.checkFiringSnoozeSessions(new Date(first + 5 * 60_000))).toHaveLength(1);
  });
});

describe("postSnoozeCleanup", () => {
  it("clears the snooze and saves the alarm as rung", async () => {
    const alarm = makeAlarm({ repeatDays: [0, 1, 2, 3, 4, 5, 6] });
    await snoozeManager.snooze(alarm);
    const updated = await snoozeManager.postSnoozeCleanup(alarm);
    expect(snoozeManager.getSnoozeSession(alarm.id)).toBeUndefined();
    expect(updated.lastTriggeredAt).toBe(NOW.getTime());
    expect(updated.nextTriggerTime).toBe(at(2027, 1, 6, 7, 0).getTime());
    expect(db.dbSaveAlarm).toHaveBeenCalledWith(updated);
  });
});
