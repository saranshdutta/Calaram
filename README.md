# Calaram

A clean, **iOS-style alarm clock that runs in your browser**, built with Next.js. Set alarms with an on-screen keypad, repeat them on chosen days, snooze them, and let the app keep the screen awake so they ring on time. Alarms are stored on your device only; there is no server and no account.

> The code uses the name **Noctra** internally (`noctra-app`, `noctra-backend`).

## Features

- **Alarms** with a time, a label, repeat days (Sunday to Saturday, or none for a one-time alarm) and an on/off switch
- **Ringtones:** default, digital, gentle and pulse
- **Snooze** that you can turn on or off per alarm, with a custom length in minutes
- **Reliable timing:** the next ring time is worked out in UTC and stored with the alarm's time zone
- **Notifications and sound** when an alarm goes off, with a full-screen ringing overlay
- **Screen wake lock** so the device doesn't sleep while an alarm is pending
- **Offline-friendly:** alarms are saved in the browser's IndexedDB, and the app ships a web manifest and a service worker
- **Smooth, mobile-first UI** with animated time display, bottom sheets for the alarm list and settings, and a keypad for entering times
- **Sleep insights screen** with a wake score and suggestions (currently shows sample numbers)

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4, `clsx`, `tailwind-merge` |
| Animation | Framer Motion |
| State | Zustand |
| Icons | Lucide |
| Storage | IndexedDB |

## Project structure

```
.
├── backend/                 # pure TypeScript alarm logic, runs in the browser
│   ├── core/                # alarmEngine, scheduler, snoozeManager,
│   │                        # audioManager, notificationManager, wakeLockManager
│   ├── storage/             # IndexedDB persistence
│   └── types/               # the Alarm data model
└── frontend/                # Next.js app
    └── src/
        ├── app/             # layout and page
        ├── components/      # keypad, display, sheets, ringing overlay
        ├── hooks/           # useAlarmEngine, useWakeLock
        └── store/           # Zustand alarm store
```

The frontend imports the engine through the `@backend` alias, so the two folders must stay side by side.

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/saranshdutta/Calaram.git
cd Calaram/frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Allow notifications when your browser asks, so alarms can alert you.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Good to know

Browsers can pause background tabs, so keep the app open (or installed as a PWA) for alarms to ring reliably.

## License

Released under the [MIT License](LICENSE).
