"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";
import type { RepeatDay, RingtoneId } from "@backend/types/alarm";

export const SettingsSheets: React.FC = () => {
  const activeSheet = useAlarmStore(s => s.activeSheet);
  const setActiveSheet = useAlarmStore(s => s.setActiveSheet);
  const alarms = useAlarmStore(s => s.alarms);
  const [selectedDays, setSelectedDays] = useState<RepeatDay[]>([]);
  const [selectedSnooze, setSelectedSnooze] = useState(9);
  const [selectedSound, setSelectedSound] = useState<RingtoneId>("default");

  const isOpen = ["repeat", "snooze", "sound"].includes(activeSheet);
  const activeAlarm = alarms[alarms.length - 1];

  const handleClose = () => setActiveSheet("none");

  const handleDayToggle = (day: RepeatDay) => {
    setSelectedDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const handleSnoozeSelect = async (minutes: number) => {
    setSelectedSnooze(minutes);
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    if (activeAlarm) {
      const updated = { ...activeAlarm, snoozeDurationMinutes: minutes, updatedAt: now };
      const { dbSaveAlarm } = await import("@backend/storage/indexedDB");
      const { alarmEngine } = await import("@backend/core/alarmEngine");
      await dbSaveAlarm(updated);
      const updated_alarms = alarms.map(a => a.id === activeAlarm.id ? updated : a);
      alarmEngine.setAlarms(updated_alarms);
      useAlarmStore.setState({ alarms: updated_alarms });
    }
  };

  const handleSoundSelect = async (soundId: RingtoneId) => {
    setSelectedSound(soundId);
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    if (activeAlarm) {
      const updated = { ...activeAlarm, ringtoneId: soundId, updatedAt: now };
      const { dbSaveAlarm } = await import("@backend/storage/indexedDB");
      const { alarmEngine } = await import("@backend/core/alarmEngine");
      await dbSaveAlarm(updated);
      const updated_alarms = alarms.map(a => a.id === activeAlarm.id ? updated : a);
      alarmEngine.setAlarms(updated_alarms);
      useAlarmStore.setState({ alarms: updated_alarms });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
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
              if (offset.y > 140 || velocity.y > 500) handleClose();
            }}
            className="fixed bottom-0 left-0 right-0 h-[60dvh] bg-[#1C1C1E] rounded-t-[32px] z-50 flex flex-col overflow-hidden shadow-[0_-8px_40px_rgba(0,0,0,0.6)]"
          >
            {/* Handle */}
            <div className="w-full flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-12 h-1.5 bg-[#48484A] rounded-full" />
            </div>

            {/* Header */}
            <div className="px-6 py-3 flex justify-between items-center border-b border-[#38383A] shrink-0">
              <h2 className="text-white text-[22px] font-semibold tracking-tight capitalize">
                {activeSheet} Settings
              </h2>
              <button
                onClick={handleClose}
                className="text-[#FF9F0A] text-[17px] font-medium active:opacity-60 transition-opacity"
              >
                Done
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto px-4 py-6">
              {activeSheet === "repeat" && (
                <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                  {[0, 1, 2, 3, 4, 5, 6].map(i => {
                    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                    const isSelected = selectedDays.includes(i as RepeatDay);
                    return (
                      <motion.button
                        key={i}
                        onClick={() => handleDayToggle(i as RepeatDay)}
                        whileTap={{ scale: 0.98 }}
                        className="w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors"
                      >
                        <span className={cn("text-[17px]", isSelected ? "text-white font-medium" : "text-[#A5A5A5]")}>
                          Every {dayNames[i]}
                        </span>
                        <motion.div
                          animate={{ scale: isSelected ? 1 : 0.8, opacity: isSelected ? 1 : 0.3 }}
                          className={cn(
                            "w-6 h-6 rounded-full border-2 flex items-center justify-center",
                            isSelected ? "bg-[#34C759] border-[#34C759]" : "border-[#48484A]"
                          )}
                        >
                          {isSelected && <span className="text-white text-sm">✓</span>}
                        </motion.div>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {activeSheet === "snooze" && (
                <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                  {[5, 9, 15, 30].map((dur, i) => (
                    <motion.button
                      key={i}
                      onClick={() => handleSnoozeSelect(dur)}
                      whileTap={{ scale: 0.98 }}
                      className={cn(
                        "w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors",
                        selectedSnooze === dur && "bg-[#3A3A3C]"
                      )}
                    >
                      <span className={cn("text-[17px]", selectedSnooze === dur ? "text-white font-medium" : "text-[#A5A5A5]")}>
                        {dur} Minutes
                      </span>
                      {selectedSnooze === dur && <span className="text-[#FF9F0A] text-xl">✓</span>}
                    </motion.button>
                  ))}
                </div>
              )}

              {activeSheet === "sound" && (
                <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                  {["default", "apex", "beacon", "circuit", "illuminate"].map((sound, i) => {
                    const soundNames = ["Radar (Default)", "Apex", "Beacon", "Circuit", "Illuminate"];
                    return (
                      <motion.button
                        key={i}
                        onClick={() => handleSoundSelect(sound as RingtoneId)}
                        whileTap={{ scale: 0.98 }}
                        className={cn(
                          "w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors",
                          selectedSound === sound && "bg-[#3A3A3C]"
                        )}
                      >
                        <span className={cn("text-[17px]", selectedSound === sound ? "text-white font-medium" : "text-[#A5A5A5]")}>
                          {soundNames[i]}
                        </span>
                        {selectedSound === sound && <span className="text-[#FF9F0A] text-xl">✓</span>}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
