import { describe, expect, it } from "vitest";
import type { WakeEvent } from "../types/alarm";
import {
  averageTimeOfDay,
  buildSuggestions,
  computeInsights,
  formatMinutesOfDay,
  qualityFor,
  sampleEvents,
} from "../core/sleepInsights";
import { at, makeAlarm } from "./helpers";

const NOW = at(2027, 1, 15, 12, 0);

/** A finished morning: rang at ringAt, stopped after `minutes` minutes. */
function morning(daysAgo: number, snoozes: number, ring = { h: 7, m: 0 }, open = false): WakeEvent {
  const fired = at(2027, 1, 15 - daysAgo, ring.h, ring.m).getTime();
  return {
    id: `e${daysAgo}-${snoozes}-${ring.h}${ring.m}`,
    alarmId: "a1",
    label: "Alarm",
    scheduledHour: ring.h,
    scheduledMinute: ring.m,
    firedAt: fired,
    resolvedAt: open ? null : fired + (snoozes * 9 + 1) * 60_000,
    snoozeCount: snoozes,
  };
}

describe("computeInsights", () => {
  it("has no data with no history, and says so", () => {
    const r = computeInsights([], NOW);
    expect(r).toMatchObject({ hasData: false, wakeScore: null, quality: null, avgWakeMinutes: null, cleanStreak: 0 });
  });

  it("scores 100 when you never snooze", () => {
    const events = [1, 2, 3, 4].map(d => morning(d, 0));
    const r = computeInsights(events, NOW);
    expect(r.wakeScore).toBe(100);
    expect(r.quality).toBe("Excellent");
    expect(r.cleanStreak).toBe(4);
  });

  it("each snooze costs 20 points, averaged over the mornings", () => {
    // mornings: 0 snoozes (100), 1 snooze (80), 2 snoozes (60) -> average 80
    const r = computeInsights([morning(1, 0), morning(2, 1), morning(3, 2)], NOW);
    expect(r.wakeScore).toBe(80);
    expect(r.quality).toBe("Good");
  });

  it("a morning never scores below zero", () => {
    expect(computeInsights([morning(1, 5)], NOW).wakeScore).toBe(0);
  });

  it("counts snoozes from the last 7 days only", () => {
    const r = computeInsights([morning(1, 2), morning(6, 1), morning(8, 3)], NOW);
    expect(r.weeklySnoozes).toBe(3);
  });

  it("ignores mornings older than 14 days for the score", () => {
    const r = computeInsights([morning(1, 0), morning(20, 5)], NOW);
    expect(r.wakeScore).toBe(100);
    expect(r.samples).toBe(1);
  });

  it("ignores a ring that is still going (never stopped) for the score", () => {
    const r = computeInsights([morning(1, 0), morning(2, 4, { h: 7, m: 0 }, true)], NOW);
    expect(r.samples).toBe(1);
    expect(r.wakeScore).toBe(100);
  });

  it("the clean streak counts back from the latest and stops at the first snooze", () => {
    const events = [morning(5, 1), morning(4, 0), morning(3, 0), morning(2, 0), morning(1, 0)];
    expect(computeInsights(events, NOW).cleanStreak).toBe(4);
    expect(computeInsights([...events, morning(0, 2)], NOW).cleanStreak).toBe(0);
  });

  it("averages the time you actually stopped the alarm", () => {
    const events = [morning(1, 0, { h: 7, m: 0 }), morning(2, 0, { h: 7, m: 20 })]; // stops at 7:01 and 7:21
    expect(formatMinutesOfDay(computeInsights(events, NOW).avgWakeMinutes!)).toBe("7:11 AM");
  });
});

describe("qualityFor", () => {
  it.each([
    [100, "Excellent"],
    [85, "Excellent"],
    [84, "Good"],
    [65, "Good"],
    [64, "Fair"],
    [40, "Fair"],
    [39, "Needs work"],
    [0, "Needs work"],
  ])("%i -> %s", (score, label) => expect(qualityFor(score)).toBe(label));
});

describe("averageTimeOfDay", () => {
  it("is null with nothing to average", () => expect(averageTimeOfDay([])).toBeNull());

  it("plain times average like you expect", () => {
    expect(averageTimeOfDay([7 * 60, 8 * 60])).toBe(7 * 60 + 30);
  });

  it("handles midnight: 23:50 and 00:10 average to midnight, not noon", () => {
    expect(averageTimeOfDay([23 * 60 + 50, 10])).toBe(0);
  });
});

describe("formatMinutesOfDay", () => {
  it.each([
    [0, "12:00 AM"],
    [435, "7:15 AM"],
    [720, "12:00 PM"],
    [1439, "11:59 PM"],
  ])("%i -> %s", (m, s) => expect(formatMinutesOfDay(m)).toBe(s));
});

describe("buildSuggestions", () => {
  const alarm = makeAlarm({ hour: 6, minute: 30 });

  it("offers nothing without an alarm", () => {
    expect(buildSuggestions(computeInsights([], NOW), null)).toEqual([]);
  });

  it("always gives a bedtime worked out from the alarm (8 hours before)", () => {
    const [bed] = buildSuggestions(computeInsights([], NOW), alarm);
    expect(bed).toMatchObject({ id: "bedtime", title: "Be asleep by 10:30 PM" });
    expect(bed.setTime).toBeUndefined();
  });

  it("bedtime wraps past midnight correctly", () => {
    const [bed] = buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 5, minute: 0 }));
    expect(bed.title).toBe("Be asleep by 9:00 PM");
  });

  it("gives no bedtime for an afternoon or evening alarm", () => {
    expect(buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 19, minute: 30 }))).toEqual([]);
    expect(buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 13, minute: 0 }))).toEqual([]);
    expect(buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 1, minute: 0 }))).toEqual([]);
  });

  it("still gives a bedtime for the earliest and latest morning alarms", () => {
    expect(buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 3, minute: 0 })).map(s => s.id)).toEqual(["bedtime"]);
    expect(buildSuggestions(computeInsights([], NOW), makeAlarm({ hour: 11, minute: 59 })).map(s => s.id)).toEqual(["bedtime"]);
  });

  it("suggests the real wake-up time if you snooze a lot", () => {
    // alarm 6:30, but you really get up about 7:00 after 1 snooze each of 3 mornings
    const events = [1, 2, 3].map(d => morning(d, 3, { h: 6, m: 30 }));
    const insights = computeInsights(events, NOW); // stops at 6:58
    const s = buildSuggestions(insights, alarm);
    const move = s.find(x => x.id === "move-to-real-wake-time");
    expect(move?.setTime).toEqual({ hour: 7, minute: 0 });
    expect(move?.title).toBe("Set it for 7:00 AM");
  });

  it("does not nag people who barely snooze", () => {
    const insights = computeInsights([morning(1, 1), morning(2, 0)], NOW);
    expect(buildSuggestions(insights, alarm).map(s => s.id)).toEqual(["bedtime"]);
  });
});

describe("sampleEvents", () => {
  it("makes a believable, repeatable week and a half of mornings", () => {
    const a = sampleEvents(NOW);
    expect(a).toHaveLength(10);
    expect(sampleEvents(NOW)).toEqual(a);
    const r = computeInsights(a, NOW);
    expect(r.hasData).toBe(true);
    expect(r.wakeScore).toBeGreaterThan(70);
  });
});
