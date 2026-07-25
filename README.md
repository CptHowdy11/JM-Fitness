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
- AI workout adaptation based on location, time, equipment, and circumstances
- AI nutrition estimates that prefill calories and macros for review
- AI-generated motivational messages
- A rotating, source-linked historical athletic feat
- Protected cross-device cloud snapshots with explicit restore
- In-app feedback queue with overnight review status
- Nightly compact JSON backups to a private Google Drive folder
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

Workout information is saved immediately in the current browser under `jm-fitness-state-v1`. After a device is connected with the private sync code, each change is also copied to Cloudflare D1. The Feedback & Backup screen can explicitly restore that cloud copy.

Each night, a Codex automation writes the latest D1 snapshot to the private `JM Fitness Backups` Google Drive folder. The same run reviews submitted app feedback; safe authorized changes may appear the next morning, while sensitive or unclear requests are marked as needing approval.

## AI integration

The browser sends AI requests to the `jm-fitness-ai` Cloudflare Worker. The Worker tries Gemini when a valid encrypted secret is available and automatically falls back to Cloudflare Workers AI. No credential is placed in browser source. Food values are estimates and should be checked against labels when precision matters. See `api/README.md`.

Workout adaptations include recent weigh-ins, detailed exercise logs, food history, today's nutrition, and the established walking and strength baseline. Only a bounded recent history is sent, keeping requests useful without sending the entire local archive.
