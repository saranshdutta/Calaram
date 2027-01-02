import { describe, expect, it } from "vitest";
import { createAlarm, disableAlarm, enableAlarm, patchAlarm, pickActiveAlarm } from "../core/alarmModel";
import { at, makeAlarm } from "./helpers";

describe("createAlarm", () => {
  it("an alarm set at night for the morning is scheduled for tomorrow", () => {
    // The real-world case. It used to end up with no ring time at all.
    const alarm = createAlarm({ hour: 7, minute: 0 }, at(2027, 1, 4, 21, 30));
    expect(alarm.nextTriggerTime).toBe(at(2027, 1, 5, 7, 0).getTime());
    expect(alarm.enabled).toBe(true);
    expect(alarm.lastTriggeredAt).toBeNull();
  });

  it("uses the defaults the app promises", () => {
    const alarm = createAlarm({ hour: 6, minute: 45 }, at(2027, 1, 4, 5, 0));
    expect(alarm).toMatchObject({ label: "Alarm", repeatDays: [], ringtoneId: "default", snoozeDurationMinutes: 9 });
    expect(alarm.nextTriggerTime).toBe(at(2027, 1, 4, 6, 45).getTime());
  });

  it("gives every alarm its own id", () => {
    const now = at(2027, 1, 4, 5, 0);
    expect(createAlarm({ hour: 7, minute: 0 }, now).id).not.toBe(createAlarm({ hour: 7, minute: 0 }, now).id);
  });
});

describe("enableAlarm / disableAlarm", () => {
  it("re-enabling a one-time alarm that already rang schedules it again", () => {
    const rung = makeAlarm({ hour: 7, enabled: false, lastTriggeredAt: at(2027, 1, 4, 7, 0).getTime() });
    const back = enableAlarm(rung, at(2027, 1, 4, 21, 0));
    expect(back.enabled).toBe(true);
    expect(back.nextTriggerTime).toBe(at(2027, 1, 5, 7, 0).getTime());
  });

  it("re-enabling a repeating alarm finds its next day", () => {
    const weekly = makeAlarm({ hour: 7, repeatDays: [1], enabled: false });
    expect(enableAlarm(weekly, at(2027, 1, 4, 8, 0)).nextTriggerTime).toBe(at(2027, 1, 11, 7, 0).getTime());
  });

  it("disabling clears the next ring time", () => {
    const off = disableAlarm(makeAlarm({ nextTriggerTime: 123 }), at(2027, 1, 4, 8, 0));
    expect(off).toMatchObject({ enabled: false, nextTriggerTime: null });
  });
});

describe("patchAlarm", () => {
  const now = at(2027, 1, 4, 21, 0);

  it("changing repeat days works out the next ring time again", () => {
    const alarm = createAlarm({ hour: 7, minute: 0 }, now);
    const weekdays = patchAlarm(alarm, { repeatDays: [1, 2, 3, 4, 5] }, now);
    expect(weekdays.repeatDays).toEqual([1, 2, 3, 4, 5]);
    expect(weekdays.nextTriggerTime).toBe(at(2027, 1, 5, 7, 0).getTime());
  });

  it("moving the time works out the next ring time again", () => {
    const alarm = createAlarm({ hour: 7, minute: 0 }, now);
    expect(patchAlarm(alarm, { hour: 6, minute: 30 }, now).nextTriggerTime).toBe(at(2027, 1, 5, 6, 30).getTime());
  });

  it("changing only the sound or snooze length keeps the schedule", () => {
    const alarm = createAlarm({ hour: 7, minute: 0 }, now);
    const changed = patchAlarm(alarm, { ringtoneId: "pulse", snoozeDurationMinutes: 15 }, now);
    expect(changed.nextTriggerTime).toBe(alarm.nextTriggerTime);
    expect(changed).toMatchObject({ ringtoneId: "pulse", snoozeDurationMinutes: 15 });
  });

  it("does not switch a disabled alarm back on", () => {
    const off = makeAlarm({ enabled: false, nextTriggerTime: null });
    const moved = patchAlarm(off, { hour: 9 }, now);
    expect(moved.enabled).toBe(false);
    expect(moved.nextTriggerTime).toBeNull();
  });

  it("does not change the alarm it was given", () => {
    const alarm = createAlarm({ hour: 7, minute: 0 }, now);
    const copy = structuredClone(alarm);
    patchAlarm(alarm, { hour: 9 }, now);
    expect(alarm).toEqual(copy);
  });
});

describe("pickActiveAlarm", () => {
  it("returns null when there are no alarms", () => {
    expect(pickActiveAlarm([])).toBeNull();
  });

  it("picks the most recent alarm that is on", () => {
    const a = makeAlarm({ id: "a", enabled: true });
    const b = makeAlarm({ id: "b", enabled: true });
    const c = makeAlarm({ id: "c", enabled: false });
    expect(pickActiveAlarm([a, b, c])?.id).toBe("b");
  });

  it("falls back to the most recent alarm when all are off", () => {
    const a = makeAlarm({ id: "a", enabled: false });
    const b = makeAlarm({ id: "b", enabled: false });
    expect(pickActiveAlarm([a, b])?.id).toBe("b");
  });
});
