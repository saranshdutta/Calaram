"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";
import { wakeHistory } from "@backend/core/wakeHistory";
import { computeInsights, buildSuggestions, sampleEvents, formatMinutesOfDay } from "@backend/core/sleepInsights";
import { pickActiveAlarm } from "@backend/core/alarmModel";
import type { WakeEvent } from "@backend/types/alarm";

type Loaded = { events: WakeEvent[]; at: Date };

export const SleepIntelligenceOverlay: React.FC = () => {
  const activeSheet = useAlarmStore(s => s.activeSheet);
  const setActiveSheet = useAlarmStore(s => s.setActiveSheet);
  const alarms = useAlarmStore(s => s.alarms);
  const updateAlarm = useAlarmStore(s => s.updateAlarm);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [showSample, setShowSample] = useState(false);

  const isOpen = activeSheet === "intelligence";
  const alarm = pickActiveAlarm(alarms);

  // Read the saved wake history each time the sheet opens.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    wakeHistory
      .load(0)
      .then(events => { if (!cancelled) setLoaded({ events, at: new Date() }); })
      .catch(() => { if (!cancelled) setLoaded({ events: [], at: new Date() }); });
    return () => { cancelled = true; };
  }, [isOpen]);

  const events = useMemo(() => {
    if (!loaded) return [];
    return showSample ? sampleEvents(loaded.at) : loaded.events;
  }, [loaded, showSample]);

  const insights = useMemo(() => (loaded ? computeInsights(events, loaded.at) : null), [events, loaded]);
  const suggestions = useMemo(() => (insights ? buildSuggestions(insights, alarm) : []), [insights, alarm]);

  const close = () => { setActiveSheet("none"); setShowSample(false); };

  const lastMornings = events
    .filter(e => e.resolvedAt !== null)
    .sort((a, b) => a.firedAt - b.firedAt)
    .slice(-14);

  const scoreColor =
    insights?.quality === "Excellent" ? "text-[#34C759]"
    : insights?.quality === "Good" ? "text-[#FFD60A]"
    : "text-[#FF9F0A]";

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-md"
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-label="Sleep insights"
            initial={{ y: "100%" }}
            animate={{ y: "0%" }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 26, stiffness: 220 }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={0.15}
            onDragEnd={(_, { offset, velocity }) => {
              if (offset.y > 140 || velocity.y > 500) close();
            }}
            className="fixed bottom-0 left-0 right-0 h-[92dvh] bg-[#000000] rounded-t-[36px] z-50 flex flex-col overflow-hidden shadow-[0_-8px_40px_rgba(0,0,0,0.8)] border border-white/10 max-w-[480px] mx-auto"
          >
            <div className="w-full flex justify-center pt-4 pb-2 cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-12 h-1.5 bg-[#48484A] rounded-full" />
            </div>

            <div className="px-6 py-4 flex justify-between items-center shrink-0">
              <h2 className="text-white text-[32px] font-bold tracking-tight">Sleep insights</h2>
              <button
                onClick={close}
                aria-label="Close"
                className="bg-[#2C2C2E] w-[30px] h-[30px] rounded-full flex items-center justify-center text-[#A5A5A5] text-[14px] font-bold active:bg-[#3A3A3C] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-2 pb-12 flex flex-col gap-4">
              {showSample && (
                <div className="flex items-center justify-between gap-3 rounded-[16px] bg-[#FF9F0A]/15 border border-[#FF9F0A]/40 px-4 py-3">
                  <p className="text-[#FFB340] text-[14px] leading-snug">
                    Sample data: 10 made-up mornings, so you can see how this screen looks.
                  </p>
                  <button
                    onClick={() => setShowSample(false)}
                    className="text-[#FF9F0A] text-[14px] font-semibold shrink-0 active:opacity-60"
                  >
                    Hide
                  </button>
                </div>
              )}

              {!loaded ? (
                <p className="text-[#8E8E93] text-[15px] px-1">Loading…</p>
              ) : !insights?.hasData ? (
                <div className="bg-[#1C1C1E] rounded-[24px] p-6 shrink-0">
                  <h3 className="text-white text-[20px] font-semibold">No wake history yet</h3>
                  <p className="text-[#A5A5A5] text-[15px] mt-2 leading-snug">
                    Each time an alarm rings and you stop it, Calaram saves when it rang and how often you snoozed.
                    That stays on this device. After a few mornings your wake score shows up here.
                  </p>
                  <button
                    onClick={() => setShowSample(true)}
                    className="mt-5 rounded-full bg-[#FF9F0A] text-black text-[16px] font-semibold px-5 py-2.5 active:opacity-70 transition-opacity"
                  >
                    Show sample data
                  </button>
                </div>
              ) : (
                <>
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-[#1C1C1E] rounded-[24px] p-5 relative overflow-hidden shrink-0"
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF9F0A]/20 rounded-full blur-2xl -mr-10 -mt-10" />
                    <h3 className="text-[#8E8E93] text-[15px] font-semibold mb-1">Wake score</h3>
                    <div className="flex items-end gap-2">
                      <span className="text-white text-[56px] font-semibold tracking-tighter leading-none">{insights.wakeScore}</span>
                      <span className={cn("text-[20px] font-medium mb-1", scoreColor)}>{insights.quality}</span>
                    </div>
                    <p className="text-[#A5A5A5] text-[14px] mt-3 leading-snug">
                      Average of your last {insights.samples} {insights.samples === 1 ? "morning" : "mornings"}.
                      Each one starts at 100 and loses 20 points for every snooze.
                    </p>

                    {lastMornings.length > 0 && (
                      <div className="flex gap-1.5 mt-4" aria-label="Recent mornings">
                        {lastMornings.map(m => (
                          <span
                            key={m.id}
                            title={`${new Date(m.firedAt).toLocaleDateString()}: ${m.snoozeCount} ${m.snoozeCount === 1 ? "snooze" : "snoozes"}`}
                            className={cn(
                              "h-2.5 flex-1 rounded-full",
                              m.snoozeCount === 0 ? "bg-[#34C759]" : m.snoozeCount === 1 ? "bg-[#FF9F0A]" : "bg-[#FF453A]"
                            )}
                          />
                        ))}
                      </div>
                    )}
                    <p className="text-[#8E8E93] text-[12px] mt-2">Green: no snooze. Orange: 1 snooze. Red: 2 or more.</p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 }}
                    className="grid grid-cols-2 gap-4 shrink-0"
                  >
                    <div className="bg-[#1C1C1E] rounded-[24px] p-5">
                      <h3 className="text-[#8E8E93] text-[13px] font-semibold mb-2">Usually up at</h3>
                      <span className="text-white text-[26px] font-medium tracking-tight">
                        {insights.avgWakeMinutes === null ? "—" : formatMinutesOfDay(insights.avgWakeMinutes)}
                      </span>
                    </div>
                    <div className="bg-[#1C1C1E] rounded-[24px] p-5">
                      <h3 className="text-[#8E8E93] text-[13px] font-semibold mb-2">Snoozes this week</h3>
                      <span className="text-white text-[26px] font-medium tracking-tight">{insights.weeklySnoozes}</span>
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.16 }}
                    className="bg-[#1C1C1E] rounded-[24px] p-5 shrink-0"
                  >
                    <h3 className="text-[#8E8E93] text-[13px] font-semibold mb-1">Mornings in a row with no snooze</h3>
                    <span className="text-white text-[26px] font-medium tracking-tight">{insights.cleanStreak}</span>
                  </motion.div>
                </>
              )}

              {suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.24 }}
                  className="bg-[#1C1C1E] rounded-[24px] p-5 shrink-0"
                >
                  <h3 className="text-white text-[20px] font-semibold mb-3">Suggestions</h3>
                  <div className="flex flex-col gap-2">
                    {suggestions.map(s => {
                      const Tag = s.setTime ? motion.button : motion.div;
                      return (
                        <Tag
                          key={s.id}
                          {...(s.setTime
                            ? {
                                onClick: () => {
                                  if (alarm && s.setTime) updateAlarm(alarm.id, { hour: s.setTime.hour, minute: s.setTime.minute });
                                  close();
                                },
                                whileTap: { scale: 0.98 },
                              }
                            : {})}
                          className="flex items-center gap-4 p-3 rounded-[16px] text-left"
                        >
                          <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-xl",
                            s.icon === "sun" ? "bg-[#FF9F0A]/20 text-[#FF9F0A]" : "bg-[#5E5CE6]/25 text-[#9A98FF]"
                          )}>
                            {s.icon === "sun" ? "☼" : "☾"}
                          </div>
                          <div className="flex-1">
                            <p className="text-white font-medium">{s.title}</p>
                            <p className="text-[#8E8E93] text-[14px] leading-snug">{s.detail}</p>
                          </div>
                          {s.setTime && <span className="text-[#FF9F0A] text-[15px] font-semibold">Use</span>}
                        </Tag>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {!alarm && loaded && (
                <p className="text-[#8E8E93] text-[14px] px-1">Save an alarm to get bedtime advice.</p>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
