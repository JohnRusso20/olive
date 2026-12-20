# Olive — product & build plan

Olive is a calorie & macro tracker that feels like a beautifully made object rather
than a spreadsheet. One unified screen per day: a liquid-glass orb that shows how
much you have left, your macros, your four meals, and a friendly agent (Olive)
you can talk to about that day.

## Principles
1. **One surface, many doors.** Every way to log (talk, photo, barcode, search,
   recents, past meals, manual) lands food in the same place: a meal on a day.
2. **Show what matters, hide the rest.** Calories left is the hero. Macros are
   one glance. Sugar/sodium/etc. live one tap deeper.
3. **Never clinical, never judgmental.** Warm language, no "good/bad food".
4. **Physical, bouncy, alive.** Springs everywhere, liquid that sloshes when you
   swipe, images that "develop" with a shader, sheets that stack like cards.
5. **Local-first.** Data lives on device (localStorage + IndexedDB). AI features
   are progressive: everything works offline, keys unlock smarter features.

## Feature checklist (see [PROGRESS.md](PROGRESS.md) for status)
- Onboarding: name, calorie baseline (manual or quick estimate), macro presets
- Day pager: swipe between days, week strip, tap date for calendar
- Calories-left liquid orb (WebGL), tap to flip left/eaten, drag to slosh
- Macro goals: protein, carbs, fat, fiber (customizable) + detail view w/ sugar etc.
- Meals: breakfast, lunch, dinner, snacks & dessert with per-meal totals
- Add sheet: search (local DB + history + remote USDA/Open Food Facts),
  recents (auto-saved), saved & past meals (pull in → tweak), manual entry
- Food detail: hero image, portion scrubber, full nutrition editable
- Camera: in-app viewfinder, photo → AI nutrition estimate → review → add
- Barcode: native BarcodeDetector or ZXing fallback → Open Food Facts
- Agent per day: tools for searching nutrition DB, history, logging/editing,
  copying meals, goals. Streams responses. Offline fallback parser.
- Generated studio food images (Gemini 3.1 Flash-Lite Image, OpenAI fallback),
  cached per food; procedural ceramic-plate fallback art
- Calendar month view with per-day rings, streak & averages
- Reminders: in-app nudges, notifications while open, .ics daily reminders
- Settings: goals, reminders, data export/import, sample data, AI status

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 + custom CSS ·
motion (springs/gestures) · zustand (persisted store) · idb-keyval (images) ·
raw WebGL shaders · Anthropic SDK (agent + vision) · Gemini / OpenAI images.
