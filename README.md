# Olive

A calorie and macro tracker built to feel like a carefully made object rather than a spreadsheet. Each day is one screen: a liquid-glass orb showing calories left, your macros, four meals, and Olive, a friendly agent you can talk to about that day.

Olive is a mobile-first web app (installable PWA). On desktop it renders inside a phone frame.

## Features

- **Day pager.** Swipe between days (the orb's liquid sloshes as you go), or use the week strip and its progress rings. The month calendar shows streaks and averages.
- **Calories left.** A WebGL liquid orb. Tap it to switch between left and eaten. It fills, splashes when food lands, and glows when you go over.
- **Goals.** Calories, protein, carbs, fat and fiber, with presets or custom values. Onboarding includes a quick estimate.
- **Meals.** Breakfast, lunch, dinner, and snacks & dessert, each with its own totals.
- **Many ways to log, one destination:**
  - Talk to Olive: "2 eggs and toast for lunch", "same breakfast as yesterday", "how am I doing?"
  - Photo: an in-app camera sends the shot to AI, you review the items and portions, then add them.
  - Barcode: native `BarcodeDetector` with a ZXing fallback, looked up on Open Food Facts.
  - Search: a built-in pantry of about 240 foods, your own history, plus USDA and Open Food Facts.
  - Recents and favorites: everything you've logged is saved automatically.
  - Past meals: pull in yesterday's breakfast, or any combination you've eaten before, then tweak it (add a latte).
  - Saved meals, quick add, and manual entry.
- **Food detail.** Hero image, a fling-able portion ruler with haptic ticks, and full nutrition (sugar, saturated fat, sodium and more), all editable.
- **Studio food images.** Generated once per food in a consistent style (soft daylight, ceramic on linen) and cached on the device. While an image generates, a shader "develops" it. Procedural plate art covers the time before it arrives, and the case with no key.
- **Reminders.** Gentle in-app nudges, notifications while the app is open, and an `.ics` export so your calendar can remind you daily.
- **Your data stays on your device.** localStorage holds the journal and IndexedDB holds images. Export and import are in Settings.

## Running locally

```bash
npm install
```

```bash
cp .env.example .env.local   # optional: add keys
```

```bash
npm run dev
```

Open http://localhost:3000. Add `?demo=1` to seed three weeks of sample history.

With no keys, everything still works. Olive answers with an on-device parser, photos fall back to "describe it", and foods show procedural plates. See `.env.example` for what each key unlocks.

## Deploying to Vercel

1. Push the repo to GitHub and import it in Vercel. The defaults work as-is (Next.js, `npm run build`).
2. Add the environment variables from `.env.example` that you want.
3. On a public URL, set `OLIVE_ACCESS_CODE` so strangers can't spend your AI credits. The AI routes also rate-limit each IP.

Camera and barcode scanning need HTTPS, which Vercel provides.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build (type-checks) |
| `npm run build:static` | Server-less copy in `out/` (on-device features only) that any static host can serve from any path |
| `npm run lint` | ESLint, including the React Compiler rules |
| `node scripts/walkthrough/offline.mjs` | Clicks through every flow on a phone viewport and saves screenshots (needs Playwright and a running dev server) |
| `node scripts/walkthrough/ai-mocked.mjs` | Same, with the agent, vision and image APIs mocked |

## Docs

- [docs/PLAN.md](docs/PLAN.md): product principles and the feature list
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is organized and how data flows
- [docs/PROGRESS.md](docs/PROGRESS.md): build status, verification notes, known limits
