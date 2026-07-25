# JM Fitness

A responsive, browser-based fitness tracker. The first release is dependency-free and stores workout data in the browser, so it can be opened locally or hosted as a static site.

## Run locally

Open `index.html` in a browser, or serve the folder with any static file server:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Current features

- Dashboard with weekly training summary and recent workouts
- Quick workout logging with multiple exercises
- Workout history with delete support
- Personalized weight-loss, nutrition, walking, strength, and safety plan
- One-tap planned workouts with prescribed exercises, sets, and target repetitions
- Daily food logging with calories and macros
- Dashboard calorie, macro, and strength-progress charts
- Daily weigh-ins with update-in-place entries, goal progress, and a 14-entry trend chart
- Speech input for food, workout notes, and plan-adaptation requests where supported
- Gemini plan-adaptation interface designed for a secure server endpoint
- Persistent browser storage
- Light and dark themes
- Responsive mobile and desktop layout
- Accessible labels, keyboard-friendly controls, and reduced-motion support

## Project map

- `index.html` — app structure
- `styles.css` — design system and responsive layout
- `app.js` — state, storage, rendering, and interactions
- `AGENTS.md` — operating instructions for future AI agents
- `docs/PROJECT_CHARTER.md` — product purpose and boundaries
- `docs/STATUS.md` — current state and next actions
- `docs/DECISIONS.md` — architectural decision log
- `docs/WORKLOG.md` — chronological activity log

## Data and privacy

Workout information is saved only in the current browser under the `jm-fitness-state-v1` local-storage key. Clearing browser data removes it. There is not yet an account, server, backup, or synchronization layer.

The personalized plan is part of the published app itself, so it is visible from every device that opens the site. Workout and food records remain device-specific until cloud synchronization is added.

## Gemini integration

The browser sends adaptation requests to the `jm-fitness-ai` Cloudflare Worker. The Gemini key is stored as an encrypted Worker secret and never placed in browser source. See `api/README.md` for the contract and security requirements.
