/**
 * WakeLockManager — acquires the Screen Wake Lock API to prevent the device
 * screen from sleeping while an alarm is active.
 * Falls back to a no-op with a warning when unsupported.
 */

class WakeLockManager {
  private wakeLock: WakeLockSentinel | null = null;
  private isAcquired = false;

  async acquire(): Promise<void> {
    if (!this.isSupported()) {
      console.warn("[WakeLock] Screen Wake Lock API not supported");
      return;
    }
    if (this.isAcquired) return;
    try {
      this.wakeLock = await (navigator as Navigator & { wakeLock: WakeLockAPI }).wakeLock.request("screen");
      this.isAcquired = true;
      this.wakeLock.addEventListener("release", () => {
        this.isAcquired = false;
        this.wakeLock = null;
      });
    } catch (e) {
      console.warn("[WakeLock] acquire failed", e);
    }
  }

  async release(): Promise<void> {
    if (!this.wakeLock || !this.isAcquired) return;
    try {
      await this.wakeLock.release();
      this.wakeLock = null;
      this.isAcquired = false;
    } catch (e) {
      console.warn("[WakeLock] release failed", e);
    }
  }

  /** Re-acquire after a visibility change (page regains focus) */
  async reacquireIfNeeded(): Promise<void> {
    if (!this.isAcquired) {
      await this.acquire();
    }
  }

  isActive(): boolean {
    return this.isAcquired;
  }

  isSupported(): boolean {
    return typeof navigator !== "undefined" && "wakeLock" in navigator;
  }
}

// Minimal type shim for the WakeLock API
interface WakeLockSentinel extends EventTarget {
  release(): Promise<void>;
  type: "screen";
}

interface WakeLockAPI {
  request(type: "screen"): Promise<WakeLockSentinel>;
}

export const wakeLockManager = new WakeLockManager();
