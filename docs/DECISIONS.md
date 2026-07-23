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

