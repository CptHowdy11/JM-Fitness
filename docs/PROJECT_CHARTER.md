# Project Charter

## Product

JM Fitness is a browser-based personal workout tracker focused on quick strength-training logs and clear weekly progress.

## Primary user

An individual who wants a low-friction way to record exercises, sets, reps, and weight from a phone or computer.

## Product principles

- Fast: a routine workout should take seconds to record.
- Calm: progress information should be readable, not noisy or judgmental.
- Private by default: local data remains on the device unless the user later opts into sync.
- Progressive: the simple core should remain useful as plans, accounts, and deeper analytics are added.
- Accessible: mobile, keyboard, contrast, and reduced-motion behavior are first-class requirements.

## Version 1 scope

- Log a workout with one or more exercises.
- Review weekly totals and recent history.
- Persist data in the current browser.
- Support light and dark appearance.

## Explicitly out of scope for the first release

- Authentication, cloud sync, social features, subscriptions, nutrition, wearable integration, medical advice, and personalized training prescriptions.

## Success signals

- A user can save a workout without instructions.
- Saved workouts survive a page refresh.
- Dashboard totals accurately reflect the current week.
- The app is comfortable to use at mobile and desktop widths.

## Risks

- Local-only data can be lost when browser storage is cleared.
- No identity layer means devices do not share data.
- Exercise names are free-form, which can fragment analytics.

