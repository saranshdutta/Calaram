"use client";

import { useEffect } from "react";
import { useAlarmStore } from "@/store/alarmStore";
import { audioManager } from "@backend/core/audioManager";

/**
 * useAlarmEngine — initialises the alarm engine on first mount.
 * Must be called once at the app root level.
 */
export function useAlarmEngine() {
  const initialize = useAlarmStore(s => s.initialize);
  const isInitialized = useAlarmStore(s => s.isInitialized);

  useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [initialize, isInitialized]);

  // Unlock AudioContext on first user gesture (required by browsers)
  useEffect(() => {
    const unlock = () => {
      audioManager.unlock();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return { isInitialized };
}
