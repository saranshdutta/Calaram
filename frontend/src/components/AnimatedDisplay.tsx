"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence, useAnimationControls } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";
import { useIsClient } from "@/hooks/useIsClient";
import { formatInputDigits } from "@backend/core/timeInput";
import { pickActiveAlarm } from "@backend/core/alarmModel";

export const AnimatedDisplay: React.FC = () => {
  const currentTime = useAlarmStore(s => s.currentTime);
  const editingMode = useAlarmStore(s => s.editingMode);
  const inputDigits = useAlarmStore(s => s.inputDigits);
  const isPM = useAlarmStore(s => s.isPM);
  const alarms = useAlarmStore(s => s.alarms);
  const snoozeSession = useAlarmStore(s => s.snoozeSession);
  const invalidInputTrigger = useAlarmStore(s => s.invalidInputTrigger);

  const controls = useAnimationControls();
  const isClient = useIsClient();

  // Shake animation on invalid input
  useEffect(() => {
    if (invalidInputTrigger > 0) {
      controls.start({
        x: [0, -8, 8, -6, 6, -3, 3, 0],
        transition: { duration: 0.4 }
      });
    }
  }, [invalidInputTrigger, controls]);

  const formattedInput = formatInputDigits(inputDigits);

  // The server does not know the visitor's time or time zone, so the clock is
  // only drawn once the page is running in the browser (avoids a hydration mismatch).
  const hours = currentTime.getHours();
  const clockNum = isClient
    ? `${hours % 12 === 0 ? 12 : hours % 12}:${currentTime.getMinutes().toString().padStart(2, "0")}`
    : "-:--";
  const clockPeriod = isClient ? (hours >= 12 ? "PM" : "AM") : "";

  // The alarm the display is about (same one the sheets and the "-" key use)
  const activeAlarm = pickActiveAlarm(alarms);
  const nextAlarm = activeAlarm?.enabled ? activeAlarm : null;

  // Snooze countdown, driven by the clock that ticks every second
  const snoozeLeftMs = snoozeSession ? snoozeSession.triggersAt - currentTime.getTime() : 0;
  const snoozeCountdown =
    snoozeSession && snoozeLeftMs > 0
      ? `Snooze: ${Math.floor(snoozeLeftMs / 60000)}:${Math.floor((snoozeLeftMs % 60000) / 1000).toString().padStart(2, "0")}`
      : null;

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
