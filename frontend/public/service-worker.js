// service-worker.js — placed in /public so it's served at root scope
// Handles: offline caching, background sync, push notifications

const CACHE_NAME = "noctra-v1";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
];

// ─── Install: pre-cache static shell ─────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((e) => {
        // If any asset fails (e.g. icons don't exist yet), don't break install
        console.warn("[SW] Pre-cache partial failure:", e);
      });
    }).then(() => self.skipWaiting())
  );
});

// ─── Activate: clean old caches ───────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ─── Fetch: network-first with cache fallback ─────────────────────────────────
self.addEventListener("fetch", (event) => {
  // Only handle GET requests for same-origin
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Cache successful responses
        if (response && response.status === 200 && response.type === "basic") {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, cloned));
        }
        return response;
      })
      .catch(() => {
        // Offline fallback: serve from cache
        return caches.match(event.request).then(cached => {
          if (cached) return cached;
          // For navigation requests, serve the app shell
          if (event.request.mode === "navigate") {
            return caches.match("/");
          }
          return new Response("Offline", { status: 503 });
        });
      })
  );
});

// ─── Notification actions (Snooze / Dismiss from notification) ────────────────
self.addEventListener("notificationclick", (event) => {
  const action = event.action;
  const alarmId = event.notification.tag?.replace("alarm-", "");
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Focus existing window if open
      const existing = clients.find(c => c.url.includes(self.location.origin));
      if (existing) {
        existing.focus();
        existing.postMessage({ type: "NOTIFICATION_ACTION", action, alarmId });
      } else {
        // Open app if not running
        self.clients.openWindow("/");
      }
    })
  );
});

// ─── Background Sync (best-effort) ───────────────────────────────────────────
self.addEventListener("sync", (event) => {
  if (event.tag === "alarm-check") {
    event.waitUntil(
      self.clients.matchAll().then(clients => {
        clients.forEach(c => c.postMessage({ type: "BACKGROUND_SYNC_TICK" }));
      })
    );
  }
});
