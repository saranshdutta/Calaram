import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { Alarm } from "../types/alarm";
import { at, makeAlarm } from "./helpers";

vi.mock("../storage/indexedDB", () => ({
  dbSaveAlarm: vi.fn().mockResolvedValue(undefined),
  dbSaveSnooze: vi.fn().mockResolvedValue(undefined),
  dbDeleteSnooze: vi.fn().mockResolvedValue(undefined),
  dbGetAllSnoozeSessions: vi.fn().mockResolvedValue([]),
}));
vi.mock("../core/audioManager", () => ({ audioManager: { play: vi.fn(), stop: vi.fn() } }));
vi.mock("../core/notificationManager", () => ({ notificationManager: { show: vi.fn(), dismiss: vi.fn() } }));
vi.mock("../core/wakeLockManager", () => ({ wakeLockManager: { acquire: vi.fn(), release: vi.fn() } }));

import { audioManager } from "../core/audioManager";
import { notificationManager } from "../core/notificationManager";
import { wakeLockManager } from "../core/wakeLockManager";
import { snoozeManager } from "../core/snoozeManager";
import { computeNextTrigger } from "../core/scheduler";
import { AlarmEngine } from "../core/alarmEngine";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;

/** An alarm with its next ring time already worked out, like the store saves it. */
function ready(over: Partial<Alarm> = {}, from = new Date()): Alarm {
  const alarm = makeAlarm(over);
  return { ...alarm, nextTriggerTime: computeNextTrigger(alarm, from) };
}

let engine: AlarmEngine;
const rang = () => vi.mocked(audioManager.play).mock.calls.length;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  for (const s of snoozeManager.getAllActiveSessions()) await snoozeManager.clearSnooze(s.alarmId);
  engine = new AlarmEngine();
});
afterEach(() => {
  engine.stop();
  vi.useRealTimers();
});

describe("ringing on time", () => {
  it("rings at the set time and not before", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 58, 0));
    engine.setAlarms([ready({ hour: 7, minute: 0 })]);
    engine.start();

    vi.advanceTimersByTime(2 * MINUTE - 5 * SECOND); // 6:59:55
    expect(rang()).toBe(0);
    vi.advanceTimersByTime(4 * SECOND); // 6:59:59
    expect(rang()).toBe(0);
    vi.advanceTimersByTime(2 * SECOND); // 7:00:01
    expect(rang()).toBe(1);
  });

  it("rings only once per minute, however many ticks pass", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 50));
    engine.setAlarms([ready({ hour: 7, minute: 0 })]);
    engine.start();
    vi.advanceTimersByTime(3 * MINUTE);
    expect(rang()).toBe(1);
  });

  it("plays the alarm's ringtone, shows a notification and keeps the screen awake", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 59));
    engine.setAlarms([ready({ ringtoneId: "gentle", label: "Gym" })]);
    engine.start();
    vi.advanceTimersByTime(3 * SECOND);
    expect(audioManager.play).toHaveBeenCalledWith("gentle");
    expect(notificationManager.show).toHaveBeenCalledWith("a1", expect.stringContaining("Gym"), expect.stringContaining("7:00 AM"));
    expect(wakeLockManager.acquire).toHaveBeenCalled();
  });

  it("never rings a disabled alarm", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 50));
    engine.setAlarms([ready({ enabled: false })]);
    engine.start();
    vi.advanceTimersByTime(2 * MINUTE);
    expect(rang()).toBe(0);
  });

  it("tells listeners which alarm rang, with its new next time", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 59));
    const daily = ready({ repeatDays: [0, 1, 2, 3, 4, 5, 6] });
    engine.setAlarms([daily]);
    const seen: Alarm[] = [];
    engine.onTrigger(e => seen.push(e.alarm));
    engine.start();
    vi.advanceTimersByTime(3 * SECOND);
    expect(seen).toHaveLength(1);
    expect(seen[0].nextTriggerTime).toBe(at(2027, 1, 6, 7, 0).getTime());
    expect(seen[0].lastTriggeredAt).not.toBeNull();
  });
});

describe("repeating alarms", () => {
  it("a daily alarm rings again the next day in the same session", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 50));
    engine.setAlarms([ready({ repeatDays: [0, 1, 2, 3, 4, 5, 6] })]);
    engine.start();

    vi.advanceTimersByTime(30 * SECOND);
    expect(rang()).toBe(1);

    vi.advanceTimersByTime(DAY);
    expect(rang()).toBe(2);
  });

  it("a weekly alarm skips the days it is not set for", () => {
    vi.setSystemTime(at(2027, 1, 4, 6, 59, 50)); // Monday
    engine.setAlarms([ready({ repeatDays: [1] }, new Date())]);
    engine.start();
    vi.advanceTimersByTime(6 * DAY); // through Sunday: one ring (Monday)
    expect(rang()).toBe(1);
    vi.advanceTimersByTime(DAY + 30 * SECOND); // next Monday, just after 7:00
    expect(rang()).toBe(2);
  });
});

describe("after the computer sleeps", () => {
  it("rings an alarm that was due while asleep, once", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 0, 0));
    engine.setAlarms([ready({ hour: 7, minute: 0 })]);
    engine.start();
    vi.advanceTimersByTime(10 * SECOND);

    vi.setSystemTime(at(2027, 1, 5, 7, 30, 0)); // lid opened 90 minutes later
    vi.advanceTimersByTime(SECOND);
    expect(rang()).toBe(1);
    vi.advanceTimersByTime(5 * MINUTE);
    expect(rang()).toBe(1);
  });
});

describe("a missed alarm that is too old", () => {
  it("does not ring at 9 PM for a 7 AM alarm, but schedules the next one", () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 0, 0));
    engine.setAlarms([ready({ hour: 7, minute: 0, repeatDays: [0, 1, 2, 3, 4, 5, 6] })]);
    engine.start();
    vi.advanceTimersByTime(10 * SECOND);

    vi.setSystemTime(at(2027, 1, 5, 21, 0, 0)); // laptop reopened 14 hours later
    vi.advanceTimersByTime(SECOND);
    expect(rang()).toBe(0);

    vi.setSystemTime(at(2027, 1, 6, 6, 59, 50));
    vi.advanceTimersByTime(30 * SECOND);
    expect(rang()).toBe(1); // tomorrow's alarm still works
  });
});

describe("snooze", () => {
  it("rings again once after the snooze length, not earlier", async () => {
    vi.setSystemTime(at(2027, 1, 5, 6, 59, 59));
    const alarm = ready({ snoozeDurationMinutes: 9 });
    engine.setAlarms([alarm]);
    engine.start();
    vi.advanceTimersByTime(3 * SECOND); // rings at 7:00
    expect(rang()).toBe(1);

    await snoozeManager.snooze(alarm); // user taps snooze at about 7:00:02
    vi.advanceTimersByTime(8 * MINUTE + 20 * SECOND); // 8:20 later, snooze has 40s left
    expect(rang()).toBe(1);
    vi.advanceTimersByTime(45 * SECOND);
    expect(rang()).toBe(2);
    vi.advanceTimersByTime(3 * MINUTE);
    expect(rang()).toBe(2);
  });
});

describe("clock ticks", () => {
  it("calls listeners every second until they unsubscribe", () => {
    vi.setSystemTime(at(2027, 1, 5, 12, 0, 0));
    engine.start();
    const ticks: number[] = [];
    const off = engine.onTick(d => ticks.push(d.getTime()));
    vi.advanceTimersByTime(3 * SECOND);
    expect(ticks).toHaveLength(3);
    off();
    vi.advanceTimersByTime(3 * SECOND);
    expect(ticks).toHaveLength(3);
  });

  it("start() twice does not double the ticking", () => {
    vi.setSystemTime(at(2027, 1, 5, 12, 0, 0));
    const ticks: number[] = [];
    engine.onTick(d => ticks.push(d.getTime()));
    engine.start();
    engine.start();
    vi.advanceTimersByTime(2 * SECOND);
    expect(ticks).toHaveLength(2);
  });
});
