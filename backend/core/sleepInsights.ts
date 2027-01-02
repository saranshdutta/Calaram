import type { Alarm, WakeEvent } from "../types/alarm";
import { formatTime12h, shiftTime } from "./scheduler";

const DAY_MS = 24 * 60 * 60 * 1000;
const SCORE_WINDOW_DAYS = 14;
const SNOOZE_WINDOW_DAYS = 7;
const POINTS_LOST_PER_SNOOZE = 20;

export type WakeQuality = "Excellent" | "Good" | "Fair" | "Needs work";

export interface Insights {
  hasData: boolean;
  /** Finished ring sequences in the last 14 days that the score is based on. */
  samples: number;
  /** 0-100. Every ring starts at 100 and loses 20 per snooze. Average of the last 14 days. */
  wakeScore: number | null;
  quality: WakeQuality | null;
  /** Average time you stopped the alarm, as minutes after midnight. */
  avgWakeMinutes: number | null;
  /** Snoozes pressed in the last 7 days. */
  weeklySnoozes: number;
  /** How many of your most recent alarms ended with no snooze, in a row. */
  cleanStreak: number;
}

export function qualityFor(score: number): WakeQuality {
  if (score >= 85) return "Excellent";
  if (score >= 65) return "Good";
  if (score >= 40) return "Fair";
  return "Needs work";
}

/**
 * Average time of day. A plain average breaks near midnight (23:50 and 00:10
 * would average to noon), so this averages positions on the clock face instead.
 */
export function averageTimeOfDay(minutesOfDay: number[]): number | null {
  if (minutesOfDay.length === 0) return null;
  let x = 0;
  let y = 0;
  for (const m of minutesOfDay) {
    const angle = (m / 1440) * 2 * Math.PI;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null; // evenly spread: no meaningful average
  const angle = Math.atan2(y, x);
  const minutes = Math.round((((angle / (2 * Math.PI)) * 1440) + 1440) % 1440);
  return minutes % 1440;
}

const minutesOfDay = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};

export function computeInsights(events: WakeEvent[], now: Date = new Date()): Insights {
  const nowMs = now.getTime();
  const finished = events
    .filter((e): e is WakeEvent & { resolvedAt: number } => e.resolvedAt !== null)
    .sort((a, b) => a.firedAt - b.firedAt);

  const recent = finished.filter(e => e.firedAt >= nowMs - SCORE_WINDOW_DAYS * DAY_MS);
  const weeklySnoozes = events
    .filter(e => e.firedAt >= nowMs - SNOOZE_WINDOW_DAYS * DAY_MS)
    .reduce((sum, e) => sum + e.snoozeCount, 0);

  let cleanStreak = 0;
  for (let i = finished.length - 1; i >= 0 && finished[i].snoozeCount === 0; i--) cleanStreak++;

  if (recent.length === 0) {
    return { hasData: false, samples: 0, wakeScore: null, quality: null, avgWakeMinutes: null, weeklySnoozes, cleanStreak };
  }

  const score = Math.round(
    recent.reduce((sum, e) => sum + Math.max(0, 100 - POINTS_LOST_PER_SNOOZE * e.snoozeCount), 0) / recent.length,
  );

  return {
    hasData: true,
    samples: recent.length,
    wakeScore: score,
    quality: qualityFor(score),
    avgWakeMinutes: averageTimeOfDay(recent.map(e => minutesOfDay(e.resolvedAt))),
    weeklySnoozes,
    cleanStreak,
  };
}

export function formatMinutesOfDay(minutes: number): string {
  return formatTime12h(Math.floor(minutes / 60) % 24, minutes % 60);
}

// ── suggestions ─────────────────────────────────────────────────────────────

export interface Suggestion {
  id: "move-to-real-wake-time" | "bedtime";
  icon: "sun" | "moon";
  title: string;
  detail: string;
  /** If set, tapping the suggestion moves the alarm to this time. */
  setTime?: { hour: number; minute: number };
}

const roundTo5 = (minutes: number) => (Math.round(minutes / 5) * 5) % 1440;

/** Advice based on the real numbers. Returns nothing when there is nothing useful to say. */
export function buildSuggestions(insights: Insights, alarm: Alarm | null): Suggestion[] {
  if (!alarm) return [];
  const out: Suggestion[] = [];

  if (insights.hasData && insights.weeklySnoozes >= 3 && insights.avgWakeMinutes !== null) {
    const target = roundTo5(insights.avgWakeMinutes);
    const alarmMinutes = alarm.hour * 60 + alarm.minute;
    const later = (((target - alarmMinutes) % 1440) + 1440) % 1440; // minutes from the alarm to the real wake-up
    if (later >= 10 && later <= 120) {
      const setTime = { hour: Math.floor(target / 60), minute: target % 60 };
      out.push({
        id: "move-to-real-wake-time",
        icon: "sun",
        title: `Set it for ${formatMinutesOfDay(target)}`,
        detail: `You snoozed ${insights.weeklySnoozes} times this week and usually get up around ${formatMinutesOfDay(insights.avgWakeMinutes)}. One alarm at that time means no snoozing.`,
        setTime,
      });
    }
  }

  // Bedtime advice only makes sense for a morning wake-up alarm (3 AM to 11:59 AM).
  if (alarm.hour < 3 || alarm.hour >= 12) return out;
  const bed = shiftTime(alarm.hour, alarm.minute, -8 * 60);
  out.push({
    id: "bedtime",
    icon: "moon",
    title: `Be asleep by ${formatTime12h(bed.hour, bed.minute)}`,
    detail: `That gives you 8 hours before your ${formatTime12h(alarm.hour, alarm.minute)} alarm.`,
  });
  return out;
}

// ── sample data ─────────────────────────────────────────────────────────────

/**
 * Ten made-up mornings, so the screen can be previewed before any real alarm
 * has rung. The screen always labels this as sample data.
 */
export function sampleEvents(now: Date = new Date()): WakeEvent[] {
  const snoozes = [0, 0, 1, 0, 0, 2, 0, 0, 1, 0];
  return snoozes.map((count, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (snoozes.length - i));
    day.setHours(6, 45, 0, 0);
    const firedAt = day.getTime();
    return {
      id: `sample-${i}`,
      alarmId: "sample",
      label: "Sample",
      scheduledHour: 6,
      scheduledMinute: 45,
      firedAt,
      resolvedAt: firedAt + (count * 9 + 1) * 60_000,
      snoozeCount: count,
    };
  });
}
