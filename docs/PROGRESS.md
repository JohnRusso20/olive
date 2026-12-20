# Progress

## Status

| Area | State |
| --- | --- |
| Onboarding (name, estimate, presets, sample data) | ✅ |
| Day pager, week strip, swipe with orb slosh | ✅ |
| Liquid orb (left/eaten, splash, over-goal) | ✅ |
| Macro goals and nutrition detail sheet | ✅ |
| Meals with per-meal totals, swipe to delete with undo | ✅ |
| Add sheet: search, quick add, recents, favorites, saved and past meals | ✅ |
| Food sheet: portion scrubber, meal picker, nutrition editor, favorite | ✅ |
| Manual entry | ✅ |
| Camera: photo → AI review → add; describe fallback | ✅ (AI mocked in tests) |
| Barcode: scan or type → Open Food Facts → food sheet | ✅ (lookup mocked in tests) |
| Agent: streaming tool loop, receipts with undo, offline fallback | ✅ (Claude mocked in tests) |
| Generated studio images with develop shader | ✅ (provider mocked in tests) |
| Calendar month view, stats, streak | ✅ |
| Reminders: nudges, notifications, .ics | ✅ |
| Settings: goals, reminders, AI status, access code, export/import/reset | ✅ |
| Production build, lint, typecheck | ✅ |

## Fixes after the first deploy

- Agent: it asked about "another bagel" after adding the first, and said "lost my train of thought" while still logging a muffin. The day context was rebuilt into the system prompt on every tool-loop step, so the model saw its own additions as already logged, and the changed prefix could fail the API's thinking-history check. The snapshot is now built once and sent in the user message. The persona is shorter and stricter about length, effort is `low`, and the agent now runs on Claude Haiku. Photo recognition stays on Sonnet with a more detailed estimating prompt.
- Vision used a forced `tool_choice`, which current Claude models reject. It now uses structured output.
- Images: Gemini 3.1 Flash Lite Image at 1K (about $0.03 each), with a fallback model ID, a rewritten prompt, and the failure reason shown in Settings. The blob "plate art" placeholder is replaced by a monogram tile.
- Camera: on iOS the ZXing barcode reader's `reset()` cleared the video's `srcObject`, so going back to Photo showed black. Frames are now decoded from a canvas, and the camera hook re-binds the stream after mode switches.
- Copy: the onboarding intro was rewritten and em dashes were removed from all UI text and agent replies.

## How it was verified

The Playwright walkthroughs in `scripts/walkthrough/` drive the app on an iPhone 15 Pro viewport with a fake camera:

- `offline.mjs` runs the onboarding-to-logging paths with no AI keys: pulling in the usual breakfast, search, quick add, the scrubber, the on-device agent, day swiping, the calendar, nutrition, settings, the camera describe flow, and barcode.
- `ai-mocked.mjs` intercepts `/api/agent`, `/api/vision` and `/api/image`. It checks the multi-step tool loop (log_foods → tool_result → follow-up), that the day snapshot rides in the user message with an identical prefix on every loop step, photo results, a Photo → Barcode → Photo switch with the preview still live, and image generation through to the develop/reveal shader and cache.

Both run with no page errors.

## Known limits / ideas

- The build sandbox had no network access to Anthropic, Google, OpenAI, USDA or Open Food Facts. Those integrations follow the providers' documented request formats, but they were only exercised against mocks. Do a live smoke test after adding keys.
- Notifications fire only while the app or PWA is running. Use the `.ics` export for reminders when it's closed. True push would need a push service and VAPID keys.
- The rate limiter is in memory per serverless instance. For a busy public deployment, use Upstash or Vercel KV.
- Data is on the device only. Sync across devices would need accounts and a database.
