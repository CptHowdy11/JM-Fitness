# Decision Log

## ADR-001 — Dependency-free static MVP

Date: 2026-07-23
Status: Accepted

Use plain HTML, CSS, and JavaScript for the initial release.

Why: the repository began empty and the core product does not require a framework. This keeps setup instant, hosting flexible, and maintenance approachable. Revisit when routing, server rendering, shared component complexity, or a backend creates a demonstrated need.

## ADR-002 — Local-first persistence

Date: 2026-07-23
Status: Accepted

Store workouts in browser local storage under a versioned key.

Why: it delivers persistence without collecting personal data or requiring infrastructure. Any future schema change must migrate old records. Export/import should precede or accompany major schema work.

## ADR-003 — Free-form exercise names

Date: 2026-07-23  
Status: Accepted for MVP

Allow the user to type any exercise name and offer a small suggestion list.

Why: it avoids blocking uncommon movements. A normalized exercise library can be introduced later if analytics or program templates require it.

## ADR-004 — AI credentials remain server-side

Date: 2026-07-23
Status: Accepted

The browser calls a same-origin `/api/ai-plan` endpoint and never contains a Gemini credential.

Why: any key embedded in a public static app can be extracted and abused. GitHub Pages cannot provide a secret-holding backend, so Gemini recommendations remain unavailable until the endpoint is deployed on a suitable serverless host.

## ADR-005 — Nutrition and planned workouts extend the existing local schema

Date: 2026-07-23
Status: Accepted

Keep the existing versioned storage key and add a default empty `foods` collection when loading older data.

Why: existing workouts continue to load without a disruptive migration while food entries gain the same local-first privacy model.

## ADR-006 — Resilient server-side AI routing

Date: 2026-07-25
Status: Accepted

Route workout adaptation, food estimation, and motivational generation through one Cloudflare Worker. Try Gemini when its secret is valid, then fall back to the Cloudflare Workers AI binding.

Why: the app remains useful when one provider or credential fails, credentials stay out of the public site, and structured responses can safely preload editable workout and food forms. Generated nutrition is labeled as approximate; motivational text is original rather than falsely attributed to a real person.

## ADR-007 — Sourced historical inspiration and bounded journey context

Date: 2026-07-25
Status: Accepted

Rotate verified historical athletic feats from Olympic reference sources on the dashboard. Send a bounded recent history of weights, food, and detailed workouts to the AI adapter when requesting an adaptation.

Why: curated sources prevent invented quotations and inaccurate attribution. Recent logged performance gives the model evidence for an appropriately challenging recommendation while bounding request size and exposure.
