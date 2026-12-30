/**
 * NotificationManager — handles Web Notifications API:
 * permission requests, showing alarm notifications, and action handling.
 */

export type NotificationAction = "snooze" | "dismiss";

type NotificationActionCallback = (action: NotificationAction, alarmId: string) => void;

class NotificationManager {
  private permission: NotificationPermission = "default";
  private activeNotifications = new Map<string, Notification>();
  private actionCallback: NotificationActionCallback | null = null;

  async requestPermission(): Promise<boolean> {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return false;
    }
    if (Notification.permission === "granted") {
      this.permission = "granted";
      return true;
    }
    if (Notification.permission === "denied") {
      this.permission = "denied";
      return false;
    }
    const result = await Notification.requestPermission();
    this.permission = result;
    return result === "granted";
  }

  onAction(callback: NotificationActionCallback): void {
    this.actionCallback = callback;
  }

  show(alarmId: string, title: string, body: string): void {
    if (this.permission !== "granted") return;

    // Close any existing notification for this alarm
    this.dismiss(alarmId);

    try {
      const notification = new Notification(title, {
        body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: `alarm-${alarmId}`,
        requireInteraction: true,
        silent: false,
        // Note: actions are only supported in service worker notifications
      });

      notification.onclick = () => {
        window.focus();
        this.dismiss(alarmId);
        notification.close();
      };

      notification.onclose = () => {
        this.activeNotifications.delete(alarmId);
      };

      this.activeNotifications.set(alarmId, notification);
    } catch (e) {
      console.warn("[NotificationManager] show failed", e);
    }
  }

  dismiss(alarmId: string): void {
    const notification = this.activeNotifications.get(alarmId);
    if (notification) {
      notification.close();
      this.activeNotifications.delete(alarmId);
    }
  }

  dismissAll(): void {
    this.activeNotifications.forEach(n => n.close());
    this.activeNotifications.clear();
  }

  getPermission(): NotificationPermission {
    if (typeof window === "undefined" || !("Notification" in window)) return "denied";
    return Notification.permission;
  }

  isSupported(): boolean {
    return typeof window !== "undefined" && "Notification" in window;
  }
}

export const notificationManager = new NotificationManager();
