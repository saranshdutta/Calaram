"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { useWakeLock } from "@/hooks/useWakeLock";

export const RingingOverlay: React.FC = () => {
  const ringingAlarm = useAlarmStore(s => s.ringingAlarm);
  const stopRinging = useAlarmStore(s => s.stopRinging);
  const snoozeRinging = useAlarmStore(s => s.snoozeRinging);

  // Keep screen awake while alarm is ringing
  useWakeLock(!!ringingAlarm);

  const timeStr = ringingAlarm
    ? (() => {
        const h = ringingAlarm.hour % 12 === 0 ? 12 : ringingAlarm.hour % 12;
        const m = ringingAlarm.minute.toString().padStart(2, "0");
        return `${h}:${m}`;
      })()
    : "";

  const period = ringingAlarm ? (ringingAlarm.hour >= 12 ? "PM" : "AM") : "";

  return (
    <AnimatePresence>
      {ringingAlarm && (
        <motion.div
          key="ringing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6 } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-black overflow-hidden"
          style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {/* Intense pulsing orange radial glow - iOS style */}
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(circle at 50% 30%, rgba(255,159,10,0.6) 0%, rgba(0,0,0,0) 70%)",
            }}
          />

          {/* Secondary ambient breathing layer */}
          <motion.div
            animate={{ opacity: [0, 0.2, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 1 }}
            className="absolute inset-0 pointer-events-none bg-[#FF9F0A] mix-blend-overlay"
          />

          {/* Time section */}
          <div className="relative z-10 flex flex-col items-center mt-[15vh]">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25, delay: 0.1 }}
              className="flex flex-col items-center"
            >
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-white text-[110px] font-light tracking-tighter tabular-nums leading-none drop-shadow-[0_0_20px_rgba(255,159,10,0.4)]">
                  {timeStr}
                </span>
                <span className="text-[#FF9F0A] text-[36px] font-medium mb-3">{period}</span>
              </div>
              <p className="text-white/80 text-[24px] font-medium tracking-wide">
                {ringingAlarm.label || "Alarm"}
              </p>
            </motion.div>
          </div>

          {/* Action buttons */}
          <div className="relative z-10 flex w-full max-w-[340px] flex-col gap-4 px-6 pb-16">
            {ringingAlarm.snoozeEnabled && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={snoozeRinging}
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3, type: "spring", stiffness: 400, damping: 30 }}
                className="w-full bg-[#333333]/80 backdrop-blur-md text-white text-[22px] font-medium py-[20px] rounded-[32px] active:bg-[#444444]/80 transition-colors border border-white/10"
              >
                Snooze
                <span className="block text-[14px] text-white/50 mt-1 font-normal">
                  In {ringingAlarm.snoozeDurationMinutes} minutes
                </span>
              </motion.button>
            )}

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={stopRinging}
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 400, damping: 30 }}
              className="w-full bg-[#FF9F0A] text-white text-[28px] font-semibold py-[22px] rounded-[32px] shadow-[0_8px_32px_rgba(255,159,10,0.4)] active:opacity-80 transition-opacity"
            >
              Stop
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
