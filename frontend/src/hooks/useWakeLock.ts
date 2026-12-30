"use client";

import { useEffect, useState } from "react";
import { wakeLockManager } from "@backend/core/wakeLockManager";

/** Re-acquires wake lock whenever the document becomes visible */
export function useWakeLock(active: boolean) {
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    if (!active) {
      wakeLockManager.release().then(() => setIsHeld(false));
      return;
    }

    wakeLockManager.acquire().then(() => setIsHeld(wakeLockManager.isActive()));

    const handleVisibility = async () => {
      if (!document.hidden && active) {
        await wakeLockManager.reacquireIfNeeded();
        setIsHeld(wakeLockManager.isActive());
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [active]);

  return { isHeld, isSupported: wakeLockManager.isSupported() };
}
