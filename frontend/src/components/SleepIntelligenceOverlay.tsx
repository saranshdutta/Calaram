"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";

export const SleepIntelligenceOverlay: React.FC = () => {
  const activeSheet = useAlarmStore(s => s.activeSheet);
  const setActiveSheet = useAlarmStore(s => s.setActiveSheet);
  const alarms = useAlarmStore(s => s.alarms);

  const [stats] = useState({
    wakeScore: 92,
    wakeQuality: "Excellent" as const,
    avgWakeTime: "7:15 AM",
    weeklySnoozed: 2,
  });

  const [suggestions, setSuggestions] = useState<
    Array<{ icon: string; title: string; desc: string; action: () => void }>
  >([]);

  const isOpen = activeSheet === "intelligence";
  const activeAlarm = alarms[alarms.length - 1];

  useEffect(() => {
    if (!activeAlarm) return;

    const newSuggestions = [
      {
        icon: "☼",
        title: "Shift back 15m",
        desc: "Aligns better with your average wake time.",
        action: async () => {
          const now = Date.now();
          const { dbSaveAlarm } = await import("@backend/storage/indexedDB");
          const { alarmEngine } = await import("@backend/core/alarmEngine");
          const updated = {
            ...activeAlarm,
            minute: Math.max(0, activeAlarm.minute - 15),
            updatedAt: now,
          };
          await dbSaveAlarm(updated);
          const updated_alarms = alarms.map(a => a.id === activeAlarm.id ? updated : a);
          alarmEngine.setAlarms(updated_alarms);
          useAlarmStore.setState({ alarms: updated_alarms });
          setActiveSheet("none");
        },
      },
      {
        icon: "☾",
        title: "Wind Down",
        desc: "Aim to sleep by 11:30 PM tonight.",
        action: () => {
          alert("Create a wind-down routine reminder for 11:30 PM");
        },
      },
    ];

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSuggestions(newSuggestions);
  }, [activeAlarm, alarms, setActiveSheet]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveSheet("none")}
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-md"
          />
          <motion.div
            key="sheet"
            initial={{ y: "100%" }}
            animate={{ y: "0%" }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 26, stiffness: 220 }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={0.15}
            onDragEnd={(_, { offset, velocity }) => {
              if (offset.y > 140 || velocity.y > 500) setActiveSheet("none");
            }}
            className="fixed bottom-0 left-0 right-0 h-[92dvh] bg-[#000000] rounded-t-[36px] z-50 flex flex-col overflow-hidden shadow-[0_-8px_40px_rgba(0,0,0,0.8)] border border-white/10"
          >
            {/* Handle */}
            <div className="w-full flex justify-center pt-4 pb-2 cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-12 h-1.5 bg-[#48484A] rounded-full" />
            </div>

            {/* Header */}
            <div className="px-6 py-4 flex justify-between items-center shrink-0">
              <h2 className="text-white text-[32px] font-bold tracking-tight">Intelligence</h2>
              <button
                onClick={() => setActiveSheet("none")}
                className="bg-[#2C2C2E] w-[30px] h-[30px] rounded-full flex items-center justify-center text-[#A5A5A5] text-[14px] font-bold active:bg-[#3A3A3C] transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto px-6 py-2 pb-12 flex flex-col gap-4">

              {/* Wake Score Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#1C1C1E] rounded-[24px] p-5 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF9F0A]/20 rounded-full blur-2xl -mr-10 -mt-10" />
                <h3 className="text-[#8E8E93] text-[15px] font-semibold tracking-wide uppercase mb-1">Wake Score</h3>
                <div className="flex items-end gap-2">
                  <span className="text-white text-[56px] font-semibold tracking-tighter leading-none">{stats.wakeScore}</span>
                  <span className={cn(
                    "text-[20px] font-medium mb-1",
                    stats.wakeQuality === "Excellent" ? "text-[#34C759]" : "text-[#FF9F0A]"
                  )}>
                    {stats.wakeQuality}
                  </span>
                </div>
                <p className="text-[#A5A5A5] text-[15px] mt-3 leading-snug">
                  You woke up on time for 6 consecutive days without snoozing.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-2 gap-4"
              >
                {/* Average Wake Time */}
                <div className="bg-[#1C1C1E] rounded-[24px] p-5">
                  <h3 className="text-[#8E8E93] text-[13px] font-semibold tracking-wide uppercase mb-2">Avg Wake Time</h3>
                  <span className="text-white text-[28px] font-medium tracking-tight">{stats.avgWakeTime}</span>
                </div>
                {/* Snooze Count */}
                <div className="bg-[#1C1C1E] rounded-[24px] p-5">
                  <h3 className="text-[#8E8E93] text-[13px] font-semibold tracking-wide uppercase mb-2">Weekly Snoozes</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-white text-[28px] font-medium tracking-tight">{stats.weeklySnoozed}</span>
                    <span className="text-[#A5A5A5] text-[14px] mt-1">times</span>
                  </div>
                </div>
              </motion.div>

              {/* Suggestions */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-[#1C1C1E] rounded-[24px] p-5 mt-2"
              >
                <h3 className="text-white text-[20px] font-semibold mb-3">Suggestions</h3>
                <div className="flex flex-col gap-2">
                  {suggestions.map((suggestion, idx) => (
                    <motion.button
                      key={idx}
                      onClick={suggestion.action}
                      whileHover={{ scale: 1.02, backgroundColor: "#2C2C2E" }}
                      whileTap={{ scale: 0.98 }}
                      className="flex items-center gap-4 p-3 rounded-[16px] transition-colors hover:bg-[#2C2C2E] active:opacity-60"
                    >
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                        suggestion.icon === "☼" ? "bg-[#FF9F0A]/20" : "bg-[#34C759]/20"
                      )}>
                        <span className={cn(
                          "text-xl",
                          suggestion.icon === "☼" ? "text-[#FF9F0A]" : "text-[#34C759]"
                        )}>
                          {suggestion.icon}
                        </span>
                      </div>
                      <div className="flex-1 text-left">
                        <p className="text-white font-medium">{suggestion.title}</p>
                        <p className="text-[#8E8E93] text-[14px]">{suggestion.desc}</p>
                      </div>
                      <span className="text-[#FF9F0A] text-[18px]">→</span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
