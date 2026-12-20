# Architecture

Olive is a single-page Next.js app. The UI is one client component tree. The server is a few stateless API routes that keep API keys off the device. All user data lives on the device.

```
src/
  app/              Next.js entry: layout, page, manifest, globals.css, api/*
  components/       UI, grouped by surface (day, add, camera, agent, …) and ui/ primitives
  gl/               WebGL core, shared renderer, shaders (orb, aurora, develop, scan)
  lib/              Pure domain logic: types, nutrients math, dates, search, NLP, food DB
  services/         Browser-side effects: API calls, IndexedDB blobs, images, camera, agent
  server/           Server-only code: env/features, access guard, model clients, sources
  store/            zustand stores: useOlive (persisted data), useUI (sheets, toasts)
```

The dependency direction runs `components → services/store → lib`. `server` is imported only by `app/api`. `lib` has no React or browser dependencies.

## Data model (`lib/types.ts`, `store/useOlive.ts`)

- **Food**: a library item (name, serving, nutrients per serving, category, source, favorite, use count). Every logged food is upserted into the library, which is how auto-save, recents and search history work.
- **Entry**: a logged food on a day. It stores a full snapshot of the food (name, serving, nutrients), a `quantity` in servings, the meal, and an optional `photoId`. Because it is a snapshot, editing a library food never rewrites history.
- **SavedMeal**: a named list of `MealItem`s you can drop into any meal.
- **Goals / Profile / ReminderSettings**: settings.
- Entries are stored as `days: Record<"YYYY-MM-DD", Entry[]>` so a selector for one day returns a stable reference.

The store is persisted to `localStorage` (`olive-v1`). Blobs (generated images, your photos) go to IndexedDB through `services/blobs.ts`.

## UI composition

- `OliveApp` gates on store hydration, then shows either `Onboarding` or the day view. It also mounts the aurora background, `SheetHost`, `FlyLayer` and the toasts. When a sheet is open, the app card scales back like an iOS card stack.
- `DayView` is the pager. The orb persists across days while the macros and meals animate per day. A horizontal drag changes the day and sloshes the orb. `DayHeader` holds the greeting, title and week strip (swipe to change weeks, rings per day).
- Sheets (`components/ui/Sheet.tsx`) are spring-driven, drag-to-dismiss from the header, and stack with depth. `useUI.sheets` is a stack of typed specs, so any surface can open any other: the add sheet opens a food sheet, which can then open manual entry.
- Delight effects go through a tiny event bus (`lib/fx.ts`): `fly` animates a food thumbnail from its source to the orb, then `splash` ripples the orb's liquid.

## Shaders (`gl/`)

- `useShaderCanvas` runs a rAF loop per canvas. It caps DPR and frame rate, pauses offscreen or in hidden tabs, and idles when a frame reports nothing changed.
- `orb.ts`: liquid with a spring-driven fill level, wave, tilt and an over-goal tint.
- `aurora.ts`: a slow fbm background.
- `scan.ts`: the camera viewfinder sweep.
- `develop.ts` with `sharedRenderer.ts`: one hidden WebGL context renders the "developing photo" effect for any number of thumbnails and copies frames into 2D canvases. This avoids the browser's limit on live contexts. When an image arrives, it dissolves in through the same shader.
- Without WebGL or with reduced motion, everything degrades to CSS.

## Food images

`services/foodImages.ts` keys images by normalized food name and category, then:

1. returns the cached blob from IndexedDB, or
2. queues `/api/image` (at most 2 at a time). The server builds one consistent studio prompt (`server/imageGen.ts`, with a category-specific vessel) and calls Gemini 3.1 Flash Lite Image (Nano Banana 2 Lite, about $0.03 an image at 1K). If that model ID is unknown or retired it falls back to `gemini-2.5-flash-image` and remembers the one that worked. If Gemini fails for any reason (bad key, quota, timeout), OpenAI is tried next at low quality (`gpt-image-2.6-flare`, then older IDs if that one is not on the account). Each provider remembers which model worked. Failures come back with a short reason that Settings shows under "Studio food images".

`FoodImage` layers a quiet placeholder (`PlateArt`: a tinted wash with the food's initial in the display serif), the develop shader while generating, and the final photo.

## Search and nutrition

- `lib/foodDb.ts`: a curated offline pantry of about 240 foods with aliases.
- `lib/search.ts`: tokenizing, light stemming, and scoring across the pantry and your library.
- `/api/food/search`: USDA FoodData Central and Open Food Facts, normalized to `FoodCandidate`.
- `/api/barcode/[code]`: Open Food Facts product lookup.
- `lib/nlp.ts`: parses "2 eggs and a slice of toast for lunch" into quantities and a meal. The offline agent and quick add both use it.

## The agent

The client runs the loop, and the server is a thin streaming proxy:

1. `services/agent/client.ts` builds a day snapshot once per message (`agent/context.ts`: the time, goals, the day's entries and totals, and your most frequent foods) and puts it at the top of the new user message as `<day_snapshot>`. The system prompt is only the persona and never changes, so every step of one tool loop shares the same prefix. Rebuilding the snapshot in `system` on each step made the model treat its own additions as already logged, and the API can reject a request whose earlier thinking no longer matches its prefix.
2. The route streams Claude's response as NDJSON: `{type:"text",delta}` events, then a `{type:"final",content,stop_reason}`. The persona and tool definitions use prompt caching. Requests run at `effort: "low"` (short replies, tight tool use) on Claude Haiku by default (`OLIVE_AGENT_MODEL`). Photo recognition runs on Claude Sonnet (`OLIVE_VISION_MODEL`) at `effort: "medium"`, with a step-by-step portion-estimating prompt. Server-side refusal fallbacks are sent only to models that support them; Haiku does not.
3. On `tool_use`, the client runs the tools locally against the store (`agent/executor.ts`), returns `tool_result`s, and loops (up to 8 steps).
4. Each change produces an `ActionReceipt`. The chat shows it as a card with Undo (`undoReceipt`). If a later step fails after something was already changed, the reply points to the receipt instead of claiming nothing happened.

Tools are defined in `services/agent/tools.ts`: `search_foods`, `search_history`, `get_day`, `log_foods`, `update_entry`, `remove_entries`, `copy_meal`, `set_goals`. Running them on the client keeps the server stateless and the data on the device.

If `/api/agent` returns 503 (no key) or the device is offline, `agent/offline.ts` handles greetings, summaries, suggestions, removals, "same as yesterday" copies, and parsed logging.

Photo analysis (`/api/vision`) uses structured output (`output_config.format` with `VISION_SCHEMA`), so the result is always structured items with per-serving nutrients. Current Claude models reject a forced `tool_choice`, so don't go back to that.

## Server guard

`server/guard.ts` applies to the AI routes. It checks the optional access code (the `x-olive-code` header, compared with `OLIVE_ACCESS_CODE`) and runs an in-memory per-IP sliding-window rate limiter. `/api/status` reports which features are configured, and the UI adapts to it.

## Reminders

`services/reminders.ts` registers `public/sw.js`, schedules notifications for the reminder times while the app is open, and builds an `.ics` file with daily `RRULE`s for reliable reminders when it's closed. Meal cards also show an in-app nudge after a meal's time passes.

## Conventions

- Styling: Tailwind utilities plus a few component classes (`glass`, `card`, `btn-ink`, `field`, …) in `@layer components`, so utilities always win. Design tokens are CSS variables in `globals.css`.
- Motion: spring presets in `ui/Pressable.tsx`. Every pressable squishes, and haptics come from `lib/haptics.ts`.
- React Compiler lint rules are on: no ref writes during render, and no prop-to-state syncing in effects (use the draft-on-focus pattern instead, as in `Stepper` and `NutritionEditor`).
