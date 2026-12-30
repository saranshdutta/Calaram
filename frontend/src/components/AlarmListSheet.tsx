"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";

function formatH12(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${minute.toString().padStart(2, "0")} ${period}`;
}

export const AlarmListSheet: React.FC = () => {
  const alarms = useAlarmStore(s => s.alarms);
  const activeSheet = useAlarmStore(s => s.activeSheet);
  const setActiveSheet = useAlarmStore(s => s.setActiveSheet);
  const toggleAlarm = useAlarmStore(s => s.toggleAlarm);
  const removeAlarm = useAlarmStore(s => s.removeAlarm);

  const isListOpen = activeSheet === "list";

  return (
    <AnimatePresence>
      {isListOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveSheet("none")}
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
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
            className="fixed bottom-0 left-0 right-0 h-[85dvh] bg-[#1C1C1E] rounded-t-[32px] z-50 flex flex-col overflow-hidden shadow-[0_-8px_40px_rgba(0,0,0,0.6)]"
          >
            {/* Handle */}
            <div className="w-full flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-12 h-1.5 bg-[#48484A] rounded-full" />
            </div>

            {/* Header */}
            <div className="px-6 py-3 flex justify-between items-center border-b border-[#38383A] shrink-0">
              <h2 className="text-white text-[28px] font-semibold tracking-tight">Alarms</h2>
              <button
                onClick={() => setActiveSheet("none")}
                className="text-[#FF9F0A] text-[17px] font-medium active:opacity-60 transition-opacity"
              >
                Done
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 py-3 pb-12">
              <AnimatePresence mode="popLayout">
                {alarms.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center pt-24 text-[#636366]"
                  >
                    <p className="text-xl font-medium">No Alarms</p>
                    <p className="text-sm mt-2 text-[#48484A]">
                      Tap + on the keypad to add one
                    </p>
                  </motion.div>
                ) : (
                  alarms.map(alarm => (
                    <motion.div
                      key={alarm.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
                      className="relative bg-[#2C2C2E] rounded-[22px] mb-3 overflow-hidden group"
                    >
                      {/* Swipe to delete background */}
                      <div className="absolute inset-0 bg-[#FF453A] flex justify-end items-center pr-6">
                        <span className="text-white font-medium">Delete</span>
                      </div>

                      {/* Foreground Card */}
                      <motion.div
                        drag="x"
                        dragConstraints={{ left: -100, right: 0 }}
                        dragElastic={0.1}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -80) removeAlarm(alarm.id);
                        }}
                        className="relative bg-[#2C2C2E] rounded-[22px] p-5 flex items-center justify-between"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-[#8E8E93] text-[13px] font-medium mb-1 truncate">
                            {alarm.label}
                            {alarm.repeatDays.length > 0 && (
                              <span className="ml-2 text-[#FF9F0A]">
                                {formatRepeatDays(alarm.repeatDays)}
                              </span>
                            )}
                          </div>
                          <div className={cn(
                            "text-[44px] font-light tracking-tight tabular-nums leading-none",
                            alarm.enabled ? "text-white" : "text-[#48484A]"
                          )}>
                            {formatH12(alarm.hour, alarm.minute)}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-3 ml-4 shrink-0">
                          {/* iOS-style toggle */}
                          <button
                            onClick={() => toggleAlarm(alarm.id)}
                            className={cn(
                              "w-[51px] h-[31px] rounded-full flex items-center p-[2px] transition-colors duration-300",
                              alarm.enabled ? "bg-[#34C759]" : "bg-[#39393D]"
                            )}
                            aria-label={alarm.enabled ? "Disable alarm" : "Enable alarm"}
                          >
                            <motion.div
                              layout
                              className="w-[27px] h-[27px] bg-white rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.2)]"
                              animate={{ x: alarm.enabled ? 20 : 0 }}
                              transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function formatRepeatDays(days: number[]): string {
  if (days.length === 7) return "Every day";
  if (JSON.stringify([...days].sort()) === JSON.stringify([1,2,3,4,5])) return "Weekdays";
  if (JSON.stringify([...days].sort()) === JSON.stringify([0,6])) return "Weekends";
  return days.map(d => DAY_LABELS[d]).join(", ");
}
