"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAlarmStore } from "@/store/alarmStore";
import { cn } from "./IOSButton";
import { audioManager } from "@backend/core/audioManager";
import { pickActiveAlarm } from "@backend/core/alarmModel";
import { formatTime12h } from "@backend/core/scheduler";
import type { RepeatDay, RingtoneId } from "@backend/types/alarm";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DAY_PRESETS: { name: string; days: RepeatDay[] }[] = [
  { name: "Weekdays", days: [1, 2, 3, 4, 5] },
  { name: "Weekends", days: [0, 6] },
  { name: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

const SNOOZE_CHOICES = [5, 9, 10, 15, 30];

const SOUNDS: { id: RingtoneId; name: string; note: string }[] = [
  { id: "default", name: "Classic", note: "Clear beeps" },
  { id: "digital", name: "Digital", note: "Sharp buzzer" },
  { id: "gentle", name: "Gentle", note: "Soft and slow" },
  { id: "pulse", name: "Pulse", note: "Short beats" },
];

const TITLES = { repeat: "Repeat", snooze: "Snooze", sound: "Sound" } as const;

export const SettingsSheets: React.FC = () => {
  const activeSheet = useAlarmStore(s => s.activeSheet);
  const setActiveSheet = useAlarmStore(s => s.setActiveSheet);
  const alarms = useAlarmStore(s => s.alarms);
  const updateAlarm = useAlarmStore(s => s.updateAlarm);

  const isOpen = activeSheet === "repeat" || activeSheet === "snooze" || activeSheet === "sound";
  const alarm = pickActiveAlarm(alarms);

  const handleClose = () => setActiveSheet("none");

  const toggleDay = (day: RepeatDay) => {
    if (!alarm) return;
    const days = alarm.repeatDays.includes(day)
      ? alarm.repeatDays.filter(d => d !== day)
      : [...alarm.repeatDays, day].sort((a, b) => a - b);
    updateAlarm(alarm.id, { repeatDays: days as RepeatDay[] });
  };

  const chooseSound = async (id: RingtoneId) => {
    if (!alarm) return;
    updateAlarm(alarm.id, { ringtoneId: id });
    await audioManager.unlock();
    audioManager.preview(id);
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
            role="dialog"
            aria-label={`${TITLES[activeSheet as keyof typeof TITLES]} settings`}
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
            className="fixed bottom-0 left-0 right-0 h-[64dvh] bg-[#1C1C1E] rounded-t-[32px] z-50 flex flex-col overflow-hidden shadow-[0_-8px_40px_rgba(0,0,0,0.6)] max-w-[480px] mx-auto"
          >
            <div className="w-full flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-12 h-1.5 bg-[#48484A] rounded-full" />
            </div>

            <div className="px-6 py-3 flex justify-between items-center border-b border-[#38383A] shrink-0">
              <div>
                <h2 className="text-white text-[22px] font-semibold tracking-tight">
                  {TITLES[activeSheet as keyof typeof TITLES]}
                </h2>
                {alarm && (
                  <p className="text-[#8E8E93] text-[13px]">
                    For your {formatTime12h(alarm.hour, alarm.minute)} alarm
                  </p>
                )}
              </div>
              <button
                onClick={handleClose}
                className="text-[#FF9F0A] text-[17px] font-medium active:opacity-60 transition-opacity"
              >
                Done
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              {!alarm ? (
                <div className="text-center px-6 py-10">
                  <p className="text-white text-[17px] font-medium">No alarm yet</p>
                  <p className="text-[#8E8E93] text-[15px] mt-1 leading-snug">
                    Type a time, like 730, then press = to save it. Then come back here to change how it rings.
                  </p>
                </div>
              ) : (
                <>
                  {activeSheet === "repeat" && (
                    <>
                      <div className="flex gap-2 mb-4 flex-wrap">
                        {DAY_PRESETS.map(p => {
                          const on = p.days.length === alarm.repeatDays.length && p.days.every(d => alarm.repeatDays.includes(d));
                          return (
                            <button
                              key={p.name}
                              onClick={() => updateAlarm(alarm.id, { repeatDays: on ? [] : p.days })}
                              aria-pressed={on}
                              className={cn(
                                "px-4 py-2 rounded-full text-[15px] font-medium transition-colors",
                                on ? "bg-[#FF9F0A] text-black" : "bg-[#2C2C2E] text-white active:bg-[#3A3A3C]"
                              )}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                      <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                        {DAY_NAMES.map((name, i) => {
                          const isSelected = alarm.repeatDays.includes(i as RepeatDay);
                          return (
                            <motion.button
                              key={name}
                              onClick={() => toggleDay(i as RepeatDay)}
                              whileTap={{ scale: 0.98 }}
                              role="checkbox"
                              aria-checked={isSelected}
                              className="w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors"
                            >
                              <span className={cn("text-[17px]", isSelected ? "text-white font-medium" : "text-[#A5A5A5]")}>
                                Every {name}
                              </span>
                              <span
                                className={cn(
                                  "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                                  isSelected ? "bg-[#34C759] border-[#34C759]" : "border-[#48484A] opacity-40"
                                )}
                              >
                                {isSelected && <span className="text-white text-sm">✓</span>}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                      <p className="text-[#8E8E93] text-[13px] mt-3 px-1">
                        {alarm.repeatDays.length === 0 ? "Rings once, then switches itself off." : "Rings on the days ticked above and stays on."}
                      </p>
                    </>
                  )}

                  {activeSheet === "snooze" && (
                    <>
                      <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                        {SNOOZE_CHOICES.map(dur => {
                          const selected = alarm.snoozeEnabled && alarm.snoozeDurationMinutes === dur;
                          return (
                            <motion.button
                              key={dur}
                              onClick={() => updateAlarm(alarm.id, { snoozeEnabled: true, snoozeDurationMinutes: dur })}
                              whileTap={{ scale: 0.98 }}
                              className={cn(
                                "w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors",
                                selected && "bg-[#3A3A3C]"
                              )}
                            >
                              <span className={cn("text-[17px]", selected ? "text-white font-medium" : "text-[#A5A5A5]")}>
                                {dur} minutes
                              </span>
                              {selected && <span className="text-[#FF9F0A] text-xl">✓</span>}
                            </motion.button>
                          );
                        })}
                        <motion.button
                          onClick={() => updateAlarm(alarm.id, { snoozeEnabled: false })}
                          whileTap={{ scale: 0.98 }}
                          className={cn(
                            "w-full flex justify-between items-center px-4 py-3 active:bg-[#3A3A3C] transition-colors",
                            !alarm.snoozeEnabled && "bg-[#3A3A3C]"
                          )}
                        >
                          <span className={cn("text-[17px]", !alarm.snoozeEnabled ? "text-white font-medium" : "text-[#A5A5A5]")}>
                            No snooze
                          </span>
                          {!alarm.snoozeEnabled && <span className="text-[#FF9F0A] text-xl">✓</span>}
                        </motion.button>
                      </div>
                      <p className="text-[#8E8E93] text-[13px] mt-3 px-1">
                        {alarm.snoozeEnabled ? "The Snooze button rings again after this long." : "The alarm can only be stopped, not snoozed."}
                      </p>
                    </>
                  )}

                  {activeSheet === "sound" && (
                    <>
                      <div className="bg-[#2C2C2E] rounded-[12px] overflow-hidden">
                        {SOUNDS.map(sound => {
                          const selected = alarm.ringtoneId === sound.id;
                          return (
                            <motion.button
                              key={sound.id}
                              onClick={() => chooseSound(sound.id)}
                              whileTap={{ scale: 0.98 }}
                              className={cn(
                                "w-full flex justify-between items-center px-4 py-3 border-b border-[#38383A] last:border-0 active:bg-[#3A3A3C] transition-colors",
                                selected && "bg-[#3A3A3C]"
                              )}
                            >
                              <span className="text-left">
                                <span className={cn("block text-[17px]", selected ? "text-white font-medium" : "text-[#A5A5A5]")}>
                                  {sound.name}
                                </span>
                                <span className="block text-[13px] text-[#8E8E93]">{sound.note}</span>
                              </span>
                              {selected && <span className="text-[#FF9F0A] text-xl">✓</span>}
                            </motion.button>
                          );
                        })}
                      </div>
                      <p className="text-[#8E8E93] text-[13px] mt-3 px-1">Tap a sound to hear it and choose it.</p>
                    </>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
