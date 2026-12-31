# Calaram

**A calculator that is secretly an alarm clock.** Calaram looks like the iPhone calculator, but the big display is a clock and the keypad is the alarm control. Type `7 3 0`, press `=`, and a 7:30 alarm is set. It is a mobile-first web app built with Next.js. Alarms are stored on your device only; there is no server and no account.

> The code uses the name **Noctra** internally (`noctra-app`, `noctra-backend`).

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/clock.png" width="180" alt="Home screen: a calculator keypad under a large clock"><br><sub>Looks like a calculator,<br>shows the time</sub></td>
    <td align="center"><img src="docs/screenshots/set-time.png" width="180" alt="Typing 730 shows 07:30 AM, tap = to save"><br><sub>Type a time,<br>press =</sub></td>
    <td align="center"><img src="docs/screenshots/alarm-list.png" width="180" alt="Alarm list sheet with a 7:30 AM alarm"><br><sub>Press = again<br>for the alarm list</sub></td>
    <td align="center"><img src="docs/screenshots/repeat-days.png" width="180" alt="Repeat settings sheet with the days of the week"><br><sub>% opens<br>repeat days</sub></td>
    <td align="center"><img src="docs/screenshots/sleep-insights.png" width="180" alt="Sleep insights screen with a wake score"><br><sub>+/- opens sleep<br>insights (sample data)</sub></td>
  </tr>
</table>

## How to use it

| Key | What it does |
|---|---|
| `0`-`9` | Start typing an alarm time, for example `730` for 7:30 |
| `+/-` | Switch between AM and PM while typing. When you are not typing, opens the sleep insights screen |
| `×` | Delete the last digit |
| `AC` | Cancel what you are typing |
| `+` | Start a new alarm |
| `=` | Save the alarm. When you are not typing, opens the list of alarms |
| `−` | Switch off the most recently added alarm that is still on |
| `%` | Choose the repeat days |
| `÷` | Choose the snooze length (5, 9, 15 or 30 minutes) |

Repeat and snooze apply to the alarm you added most recently. In the alarm list you can flip the switch to turn an alarm on or off, and swipe an alarm to the left to delete it. When an alarm rings, a full-screen overlay appears with Snooze and Stop buttons.

## Features

- **Calculator disguise:** the keypad, colours and animations copy the iOS calculator, so the app looks ordinary at a glance
- **Alarms** with a time, repeat days (Sunday to Saturday, or none for a one-time alarm) and an on/off switch
- **Snooze** with a length you pick per alarm
- **Reliable timing:** the next ring time is worked out in UTC and stored with the alarm's time zone
- **Notifications and sound** when an alarm goes off, with a full-screen ringing overlay. Sounds are four tones made with the Web Audio API (default, digital, gentle, pulse)
- **Screen wake lock** so the device doesn't sleep while an alarm is pending
- **Offline-friendly:** alarms are saved in the browser's IndexedDB, and the app ships a web manifest and a service worker so it can be installed as a PWA
- **Sleep insights screen** with a wake score and suggestions (currently shows sample numbers, not your real data)

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4, `clsx`, `tailwind-merge` |
| Animation | Framer Motion |
| State | Zustand |
| Icons | Lucide |
| Storage | IndexedDB (via `idb`) |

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

You need [Node.js](https://nodejs.org) 20 or newer. Install the dependencies in **both** folders, because the shared engine in `backend/` has its own `node_modules`:

```bash
git clone https://github.com/saranshdutta/Calaram.git
cd Calaram
(cd backend && npm install)
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on a phone-sized screen (or use your browser's device toolbar). Allow notifications when your browser asks, so alarms can alert you.

| Command (in `frontend/`) | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Known limitations

- Browsers can pause background tabs, so keep the app open (or installed as a PWA) for alarms to ring reliably.
- The sleep insights numbers are placeholders.
- A ringtone picker exists in the code but no key opens it yet, so every alarm uses the default tone.

## License

Released under the [MIT License](LICENSE).
