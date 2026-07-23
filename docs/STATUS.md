# Current Status

Last updated: 2026-07-23

## State

The static app includes a dashboard, plan-driven and free-form workout logging, food and macro logging, local persistence, responsive styling, theme selection, speech input, and a personalized plan accessible from every device that opens the published site.

## Architecture

- Static HTML, CSS, and JavaScript
- No runtime dependencies or build process
- Browser `localStorage` persistence using schema key `jm-fitness-state-v1`
- Hash-free single-page navigation controlled in `app.js`
- Secure AI adapter contract at `POST /api/ai-plan`; no client-side credential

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

- Data is tied to one browser profile.
- Weight displays in pounds only.
- Workouts can be created and deleted but not edited.
- Personalized plan content syncs through the deployed source, but workout records do not sync between devices.
- Food records also remain device-local.
- Gemini suggestions require deployment of the protected server endpoint described in `api/README.md`.
- Speech-recognition availability varies by browser; the device keyboard’s dictation remains a fallback.
- Weekly progress uses workout count against a fixed goal of four.
