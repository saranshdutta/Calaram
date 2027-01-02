import { describe, expect, it } from "vitest";
import type { Alarm } from "../types/alarm";
import { at, makeAlarm } from "./helpers";
import {
  alreadyFiredThisMinute,
  computeNextTrigger,
  formatTime12h,
  shouldFire,
} from "../core/scheduler";

describe("computeNextTrigger: one-time alarms", () => {
  it("uses today when the time is still ahead", () => {
    const now = at(2027, 1, 4, 6, 0); // Monday 6:00
    expect(computeNextTrigger(makeAlarm({ hour: 7 }), now)).toBe(at(2027, 1, 4, 7, 0).getTime());
  });

  it("uses tomorrow when the time has passed and it never rang", () => {
    const now = at(2027, 1, 4, 21, 0); // the usual case: set at night for the morning
    expect(computeNextTrigger(makeAlarm({ hour: 7 }), now)).toBe(at(2027, 1, 5, 7, 0).getTime());
  });

  it("returns nothing once a one-time alarm has rung", () => {
    const now = at(2027, 1, 4, 21, 0);
    const rung = makeAlarm({ hour: 7, lastTriggeredAt: at(2027, 1, 4, 7, 0).getTime() });
    expect(computeNextTrigger(rung, now)).toBeNull();
  });

  it("treats a missing lastTriggeredAt like null (alarm not built by the store)", () => {
    const partial = { hour: 7, minute: 0, repeatDays: [] } as unknown as Alarm;
    const now = at(2027, 1, 4, 21, 0);
    expect(computeNextTrigger(partial, now)).toBe(at(2027, 1, 5, 7, 0).getTime());
  });

  it("does not schedule the current minute as already passed", () => {
    const now = at(2027, 1, 4, 7, 0, 0);
    // 7:00:00 exactly is not "in the future": next one-time slot is tomorrow
    expect(computeNextTrigger(makeAlarm({ hour: 7 }), now)).toBe(at(2027, 1, 5, 7, 0).getTime());
  });
});

describe("computeNextTrigger: repeating alarms", () => {
  it("picks the next matching weekday (Mon and Wed, asked on Tuesday)", () => {
    const tuesday = at(2027, 1, 5, 9, 0);
    const alarm = makeAlarm({ hour: 7, repeatDays: [1, 3] });
    expect(computeNextTrigger(alarm, tuesday)).toBe(at(2027, 1, 6, 7, 0).getTime());
  });

  it("uses later today if today matches and the time is ahead", () => {
    const monday = at(2027, 1, 4, 6, 0);
    const alarm = makeAlarm({ hour: 7, repeatDays: [1] });
    expect(computeNextTrigger(alarm, monday)).toBe(at(2027, 1, 4, 7, 0).getTime());
  });

  it("waits a week if today matches but the time has passed", () => {
    const monday = at(2027, 1, 4, 8, 0);
    const alarm = makeAlarm({ hour: 7, repeatDays: [1] });
    expect(computeNextTrigger(alarm, monday)).toBe(at(2027, 1, 11, 7, 0).getTime());
  });

  it("every day: tomorrow once today's time has passed", () => {
    const now = at(2027, 1, 4, 8, 0);
    const alarm = makeAlarm({ hour: 7, repeatDays: [0, 1, 2, 3, 4, 5, 6] });
    expect(computeNextTrigger(alarm, now)).toBe(at(2027, 1, 5, 7, 0).getTime());
  });

  it("crosses a month boundary", () => {
    const now = at(2027, 1, 31, 8, 0); // Sunday
    const alarm = makeAlarm({ hour: 7, repeatDays: [1] }); // Mondays
    expect(computeNextTrigger(alarm, now)).toBe(at(2027, 2, 1, 7, 0).getTime());
  });
});

describe("shouldFire", () => {
  const next = at(2027, 1, 5, 7, 0).getTime();
  const alarm = makeAlarm({ nextTriggerTime: next });

  it("fires at the set time", () => {
    expect(shouldFire(alarm, new Date(next))).toBe(true);
  });

  it("fires a few seconds late (timer drift)", () => {
    expect(shouldFire(alarm, new Date(next + 3_000))).toBe(true);
  });

  it("does NOT fire before the set time", () => {
    expect(shouldFire(alarm, new Date(next - 20_000))).toBe(false);
    expect(shouldFire(alarm, new Date(next - 1_000))).toBe(false);
  });

  it("stops firing after the grace period (the recovery code takes over)", () => {
    expect(shouldFire(alarm, new Date(next + 31_000))).toBe(false);
  });

  it("never fires a disabled alarm or one without a next time", () => {
    expect(shouldFire(makeAlarm({ enabled: false, nextTriggerTime: next }), new Date(next))).toBe(false);
    expect(shouldFire(makeAlarm({ nextTriggerTime: null }), new Date(next))).toBe(false);
  });
});

describe("alreadyFiredThisMinute", () => {
  it("is true within the same minute, false otherwise", () => {
    const rang = makeAlarm({ lastTriggeredAt: at(2027, 1, 5, 7, 0, 5).getTime() });
    expect(alreadyFiredThisMinute(rang, at(2027, 1, 5, 7, 0, 40))).toBe(true);
    expect(alreadyFiredThisMinute(rang, at(2027, 1, 5, 7, 1, 0))).toBe(false);
    expect(alreadyFiredThisMinute(makeAlarm(), at(2027, 1, 5, 7, 0))).toBe(false);
  });
});

describe("formatTime12h", () => {
  it.each([
    [0, 5, "12:05 AM"],
    [7, 30, "7:30 AM"],
    [12, 0, "12:00 PM"],
    [13, 9, "1:09 PM"],
    [23, 59, "11:59 PM"],
  ])("%i:%i -> %s", (h, m, expected) => {
    expect(formatTime12h(h, m)).toBe(expected);
  });
});
