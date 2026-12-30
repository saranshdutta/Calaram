"use client";

import { useEffect } from "react";
import { AnimatedDisplay } from "@/components/AnimatedDisplay";
import { Keypad } from "@/components/Keypad";
import { AlarmListSheet } from "@/components/AlarmListSheet";
import { SettingsSheets } from "@/components/SettingsSheets";
import { SleepIntelligenceOverlay } from "@/components/SleepIntelligenceOverlay";
import { RingingOverlay } from "@/components/RingingOverlay";
import { useAlarmEngine } from "@/hooks/useAlarmEngine";

export default function Home() {
  // Initialize the alarm engine (start ticker, load from IDB, register listeners)
  useAlarmEngine();

  // Register Service Worker for PWA / offline support
  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/service-worker.js", { scope: "/" })
        .then(reg => console.info("[SW] Registered:", reg.scope))
        .catch(err => console.warn("[SW] Registration failed:", err));

      // Handle messages from service worker (notification actions)
      navigator.serviceWorker.addEventListener("message", (event) => {
        const { type } = event.data ?? {};
        if (type === "BACKGROUND_SYNC_TICK") {
          // Engine is already ticking — no-op
        }
      });
    }
  }, []);

  return (
    <main className="flex flex-col h-[100dvh] w-full max-w-md mx-auto bg-black overflow-hidden relative select-none">
      <AnimatedDisplay />
      <Keypad />
      <AlarmListSheet />
      <SettingsSheets />
      <SleepIntelligenceOverlay />
      <RingingOverlay />
    </main>
  );
}
