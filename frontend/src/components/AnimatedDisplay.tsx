"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence, useAnimationControls } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";

export const AnimatedDisplay: React.FC = () => {
  const currentTime = useAlarmStore(s => s.currentTime);
  const editingMode = useAlarmStore(s => s.editingMode);
  const inputDigits = useAlarmStore(s => s.inputDigits);
  const isPM = useAlarmStore(s => s.isPM);
  const alarms = useAlarmStore(s => s.alarms);
  const snoozeSession = useAlarmStore(s => s.snoozeSession);
  const invalidInputTrigger = useAlarmStore(s => s.invalidInputTrigger);

  const controls = useAnimationControls();

  // Shake animation on invalid input
  useEffect(() => {
    if (invalidInputTrigger > 0) {
      controls.start({
        x: [0, -8, 8, -6, 6, -3, 3, 0],
        transition: { duration: 0.4 }
      });
    }
  }, [invalidInputTrigger, controls]);

  // Format display string from digits
  const formattedInput = (() => {
    const d = inputDigits;
    if (!d) return "0";
    if (d.length <= 2) return d;
    if (d.length === 3) return `${d.slice(0, 1)}:${d.slice(1)}`;
    return `${d.slice(0, 2)}:${d.slice(2)}`;
  })();

  const clockDisplay = currentTime.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const clockNum = clockDisplay.replace(/\s?(AM|PM)/, "");
  const clockPeriod = currentTime.getHours() >= 12 ? "PM" : "AM";

  // Next active alarm
  const activeAlarms = alarms.filter(a => a.enabled);
  const nextAlarm = activeAlarms.length > 0 ? activeAlarms[activeAlarms.length - 1] : null;

  // Snooze countdown
  const [snoozeCountdown, setSnoozeCountdown] = useState<string | null>(null);
  useEffect(() => {
    if (!snoozeSession) { setSnoozeCountdown(null); return; }
    const update = () => {
      const diff = snoozeSession.triggersAt - Date.now();
      if (diff <= 0) { setSnoozeCountdown(null); return; }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setSnoozeCountdown(`Snooze: ${mins}:${secs.toString().padStart(2, "0")}`);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [snoozeSession]);

  // Dynamic font size
  const displayStr = editingMode ? formattedInput : clockNum;
  // iOS calculator shrinks text as it gets longer
  const fontSize = displayStr.length > 6 ? "text-[72px]" : displayStr.length > 5 ? "text-[88px]" : "text-[94px]";

  return (
    <div className="flex-1 flex flex-col justify-end items-end px-[24px] pt-[60px] pb-[10px] w-full max-w-[420px] mx-auto overflow-hidden">
      {/* Sub-info row */}
      <AnimatePresence mode="wait">
        {snoozeCountdown ? (
          <motion.div
            key="snooze"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="text-[#FF9F0A] text-[18px] font-medium mb-2 tracking-wide"
          >
            {snoozeCountdown}
          </motion.div>
        ) : !editingMode && nextAlarm ? (
          <motion.div
            key="next-alarm"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="text-[#FF9F0A] text-[18px] font-medium mb-2 tracking-wide"
          >
            {formatH12(nextAlarm.hour, nextAlarm.minute)} · {nextAlarm.label}
          </motion.div>
        ) : editingMode ? (
          <motion.div
            key="editing"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="text-[#A5A5A5] text-[18px] font-medium mb-2 flex items-center gap-2"
          >
            <div className={cn("w-2 h-2 rounded-full", isPM ? "bg-[#FF9F0A]" : "bg-[#34C759]")} />
            {isPM ? "PM" : "AM"} · tap = to save
          </motion.div>
        ) : (
          <div key="empty" className="h-[28px] mb-2" />
        )}
      </AnimatePresence>

      {/* Main time display */}
      <motion.div 
        animate={controls}
        className="flex items-baseline justify-end w-full gap-2"
      >
        <motion.span
          layout
          key={editingMode ? "edit" : "clock"}
          className={cn(
            "text-white font-light tabular-nums tracking-tighter leading-none text-right transition-all",
            fontSize
          )}
        >
          {displayStr}
        </motion.span>
        {/* Only show AM/PM indicator when not editing, because editing has the dot indicator above */}
        {!editingMode && (
          <span className="text-[28px] text-[#A5A5A5] font-light mb-[10px] min-w-[40px]">
            {clockPeriod}
          </span>
        )}
      </motion.div>
    </div>
  );
};

function formatH12(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${minute.toString().padStart(2, "0")} ${period}`;
}
