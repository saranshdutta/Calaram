import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAlarm } from "./helpers";

vi.mock("../storage/indexedDB", () => ({
  dbSaveWakeEvent: vi.fn().mockResolvedValue(undefined),
  dbGetWakeEvents: vi.fn().mockResolvedValue([]),
}));

import * as db from "../storage/indexedDB";

let wakeHistory: typeof import("../core/wakeHistory").wakeHistory;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules(); // a fresh history (nothing open) for every test
  ({ wakeHistory } = await import("../core/wakeHistory"));
});

const saved = () => vi.mocked(db.dbSaveWakeEvent).mock.calls.map(c => ({ ...c[0] }));

describe("wakeHistory", () => {
  it("records a ring, then the stop", async () => {
    await wakeHistory.recordRing(makeAlarm({ hour: 7, minute: 15, label: "Gym" }), 1000);
    await wakeHistory.recordStop("a1", 5000);
    const [ring, stop] = saved();
    expect(ring).toMatchObject({ alarmId: "a1", label: "Gym", scheduledHour: 7, scheduledMinute: 15, firedAt: 1000, resolvedAt: null, snoozeCount: 0 });
    expect(stop).toMatchObject({ id: ring.id, resolvedAt: 5000 });
  });

  it("snoozes and the ring after them belong to the same morning", async () => {
    const alarm = makeAlarm();
    await wakeHistory.recordRing(alarm, 1000);
    await wakeHistory.recordSnooze("a1");
    await wakeHistory.recordRing(alarm, 1000 + 9 * 60_000); // rings again after the snooze
    await wakeHistory.recordSnooze("a1");
    await wakeHistory.recordStop("a1", 1000 + 20 * 60_000);
    const last = saved().at(-1)!;
    expect(last.snoozeCount).toBe(2);
    expect(new Set(saved().map(e => e.id)).size).toBe(1);
  });

  it("a later morning is a new record", async () => {
    await wakeHistory.recordRing(makeAlarm(), 1000);
    await wakeHistory.recordStop("a1", 2000);
    await wakeHistory.recordRing(makeAlarm(), 90_000_000);
    expect(new Set(saved().map(e => e.id)).size).toBe(2);
  });

  it("ignores a snooze or stop for an alarm that is not ringing", async () => {
    await wakeHistory.recordSnooze("nope");
    await wakeHistory.recordStop("nope", 1);
    expect(db.dbSaveWakeEvent).not.toHaveBeenCalled();
  });

  it("loads history from storage", async () => {
    await wakeHistory.load(123);
    expect(db.dbGetWakeEvents).toHaveBeenCalledWith(123);
  });
});
