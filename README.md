# Calaram

[![CI](https://github.com/saranshdutta/Calaram/actions/workflows/ci.yml/badge.svg)](https://github.com/saranshdutta/Calaram/actions/workflows/ci.yml)

**A calculator that is secretly an alarm clock.** Calaram looks like the iPhone calculator, but the big display is a clock and the keypad is the alarm control. Type `7 3 0`, press `=`, and a 7:30 alarm is set. It is a mobile-first web app built with Next.js. Alarms and wake history are stored on your device only; there is no server and no account.

> The code uses the name **Noctra** internally (`noctra-app`, `noctra-backend`).

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/clock.png" width="140" alt="Home screen: a calculator keypad under a large clock"><br><sub>Looks like a calculator,<br>shows the time</sub></td>
    <td align="center"><img src="docs/screenshots/set-time.png" width="140" alt="Typing 730 shows 7:30, tap = to save"><br><sub>Type a time,<br>press =</sub></td>
    <td align="center"><img src="docs/screenshots/alarm-list.png" width="140" alt="Alarm list with a 7:30 AM weekday alarm"><br><sub>Press = again<br>for the list</sub></td>
    <td align="center"><img src="docs/screenshots/repeat-days.png" width="140" alt="Repeat sheet with Weekdays selected"><br><sub>% sets the<br>repeat days</sub></td>
    <td align="center"><img src="docs/screenshots/sound.png" width="140" alt="Sound picker with four ringtones"><br><sub>. picks a sound<br>and plays it</sub></td>
    <td align="center"><img src="docs/screenshots/sleep-insights.png" width="140" alt="Sleep insights screen with a wake score, shown with sample data"><br><sub>+/- shows sleep<br>insights (sample data)</sub></td>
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
| `%` | Choose the repeat days (or tap Weekdays, Weekends, Every day) |
| `÷` | Choose the snooze length (5, 9, 10, 15 or 30 minutes, or no snooze) |
| `.` | Choose the ringtone. Tapping a sound plays it so you can hear it first |

If you type something that is not a real time, such as `1300`, the display shakes and nothing is saved.

Repeat, snooze and sound apply to the alarm shown on the display (the newest one that is on). In the alarm list you can flip the switch to turn an alarm on or off, and swipe an alarm to the left to delete it. When an alarm rings, a full-screen overlay appears with Snooze and Stop buttons.

## Features

- **Calculator disguise:** the keypad, colours and animations copy the iOS calculator, so the app looks ordinary at a glance
- **Alarms** with a time, repeat days (Sunday to Saturday, or none for a one-time alarm) and an on/off switch
- **Snooze** with a length you pick per alarm, or turn it off
- **Four ringtones** made with the Web Audio API (classic, digital, gentle, pulse), with a preview
- **Sleep insights from your real mornings:** every time an alarm rings, Calaram records when it rang, how often you snoozed and when you stopped it. The insights screen turns that into a wake score, your usual wake-up time and suggestions (see below)
- **Notifications and a full-screen ringing overlay** when an alarm goes off
- **Screen wake lock** while an alarm is ringing, so the screen stays on
- **Offline-friendly:** alarms and history are saved in the browser's IndexedDB, and the app ships a web manifest and a service worker so it can be installed as a PWA

### How the sleep insights work

Nothing on that screen is made up. Until you have real data it says so, and a "Show sample data" button previews the screen with ten made-up mornings, clearly labelled as sample data.

- **Wake score:** each morning starts at 100 and loses 20 points for every snooze (never below 0). The score is the average of your last 14 days. 85 or more is Excellent, 65 or more Good, 40 or more Fair, below that Needs work.
- **Usually up at:** the average time you stopped the alarm. It is averaged around the clock face, so 11:50 PM and 12:10 AM average to midnight, not noon.
- **Suggestions:** if you snoozed 3 or more times this week and usually get up 10 to 120 minutes after the alarm, it offers to move the alarm to that time. For a morning alarm it also gives a bedtime 8 hours earlier.

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4, `clsx`, `tailwind-merge` |
| Animation | Framer Motion |
| State | Zustand |
| Storage | IndexedDB (via `idb`) |
| Tests | Vitest (118 tests for the alarm engine) |
| CI | GitHub Actions |

## Project structure

```
.
├── backend/                 # pure TypeScript alarm logic, runs in the browser
│   ├── core/                # scheduler, alarmEngine, snoozeManager, alarmModel,
│   │                        # timeInput, wakeHistory, sleepInsights,
│   │                        # audioManager, notificationManager, wakeLockManager
│   ├── storage/             # IndexedDB persistence (alarms, snoozes, wake events)
│   ├── tests/               # Vitest tests, no browser needed
│   └── types/               # the Alarm and WakeEvent data models
└── frontend/                # Next.js app
    └── src/
        ├── app/             # layout and page
        ├── components/      # keypad, display, sheets, ringing overlay
        ├── hooks/           # useAlarmEngine, useWakeLock, useIsClient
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

Open [http://localhost:3000](http://localhost:3000) on a phone-sized screen (or use your browser's device toolbar). Allow notifications when your browser asks, so alarms can alert you.

| Command (in `frontend/`) | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

### Run the engine tests

```bash
cd backend
npm install
npm test          # 118 tests
npm run typecheck
```

The tests use fake timers, so a test can jump forward a week in a few milliseconds.

### Deploy

On Vercel, import the repo and set **Root Directory** to `frontend`. Keep "Include source files outside of the Root Directory in the Build Step" switched on, because the app imports `../backend`. Only `frontend/` is installed during the build, and CI checks that this works.

## What the tests caught

Writing tests for the alarm engine found real bugs, which are now fixed:

- Alarms could ring up to 30 seconds **early**. They now ring only at or after their time.
- A repeating alarm rang once per page load, then stopped, because the engine kept an out-of-date copy of the alarm.
- An alarm could ring twice in the same minute.
- Snoozes rang up to 30 seconds early and could fire again.
- A one-time alarm set the night before had no ring time until the page was reloaded.
- After the computer had been asleep, a very old missed alarm would ring. Alarms missed by more than an hour are now skipped.

## Known limitations

- Browsers can pause background tabs, so keep the app open (or installed as a PWA) for alarms to ring reliably.
- Wake history only records mornings when the app was open and the alarm rang. It is stored on one device and is not synced.
- Ringtones are short synthesized tones, not audio files.

## License

Released under the [MIT License](LICENSE).
