# Current Status

Last updated: 2026-07-25

## State

The app includes a dashboard, daily weight tracking, plan-driven and free-form workout logging, food and macro logging, local persistence, protected cloud snapshots, explicit restore, in-app feedback, responsive styling, theme selection, speech input, and a personalized plan.

## Architecture

- Static HTML, CSS, and JavaScript
- No runtime dependencies or build process
- Browser `localStorage` persistence using schema key `jm-fitness-state-v1`
- Hash-free single-page navigation controlled in `app.js`
- Live Cloudflare Worker AI adapter at `jm-fitness-ai.jm-fitness-cpthowdy11.workers.dev`; Gemini-first with Workers AI fallback and no client-side credential
- Protected D1 snapshot and feedback storage using a per-device sync code
- Nightly Codex automation backs up D1 to private Google Drive and reviews queued feedback

## Verification

- JavaScript syntax check: passed with Node.js on 2026-07-23.
- Static server response: passed (`HTTP 200`) on 2026-07-23.
- Automated in-app browser smoke test: blocked because the isolated browser could not reach the desktop-local preview server. Manual interaction testing remains recommended before release.

## Recommended next steps

1. Add editing for previously saved workouts.
2. Add export/import so local data can be backed up.
3. Add reusable workout templates.
4. Decide whether accounts and cloud sync are actually required.
5. Add automated browser tests once interaction scope expands.

## Known limitations

- A new browser must be connected once with the private sync code before it can back up, restore, or submit feedback.
- Cloud sync is last-write-wins; simultaneous edits on two devices are not merged.
- Weight displays in pounds only.
- Workouts can be created and deleted but not edited.
- Personalized plan content syncs through the deployed source, but workout records do not sync between devices.
- Food records also remain device-local.
- Weight records remain device-local and support one updated entry per date.
- Google rejects the configured Gemini value with `API_KEY_INVALID`; requests continue through Workers AI. Replace the encrypted secret only if Gemini specifically is required.
- AI food nutrition is an estimate and should be verified against packaging or a trusted database when precision matters.
- Speech-recognition availability varies by browser; the device keyboard’s dictation remains a fallback.
- Weekly progress uses workout count against a fixed goal of four.
