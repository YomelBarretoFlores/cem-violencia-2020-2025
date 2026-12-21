# Feature: small-screen review

Objective: verify every page is responsive and comfortable on small devices, and fix what feels cramped.
Branch: `fix/web-small-screens` (from `main` 32b241c) · Runner: `pnpm test`, `pnpm test:e2e` (web/)

## Specs

- S1 User: "Bien, ahora verifica que sea todo responsivo y se vea bien en dispositivos pequeños. porque en dispositivos pequeños quizás se ve muy ajustado los contenidos, etc."

## Tasks

- [x] T1 S1 — audit 320/360/390/768 on all 8 pages, fix cramped layouts, regression e2e — inline — 7db0511

## Log

- L1 (2026-12-20) User: "Bien, ahora verifica que sea todo responsivo y se vea bien en dispositivos pequeños. porque en dispositivos pequeños quizás se ve muy ajustado los contenidos, etc."
- L2 (2026-12-20) Audit (Playwright, 4 widths × 8 pages): no horizontal overflow anywhere. Cramped spots at 360: methodology tables squeezed into narrow columns with the last columns cut inside their scroller; KPI 2×2 grid truncating names ("Ayacu…") and wrapping deltas; "Ver tabla" text narrowing card titles; last x-axis year and the "Año 2025" note cut at the chart edge; map panel padding; methodology side nav using 5 stacked rows.
- L3 (2026-12-20) Fixes: DataTable `stack` (one card per row on phones, column name via ::before with empty alt text so accessible names stay clean; explicit table roles), used by TableBlock (≥3 columns) and AssumptionTable; KPI cases and top-department tiles span both columns on phones; chart toggle icon-only below sm (name kept); LineChart right margin 20px and annotation labels flip side when they do not fit (test RED first); map panel tighter; side nav scrolls horizontally on phones. Found while testing: the ::before label leaked into row names ("Modelo KNN …"), fixed with `content: attr(data-label) / ""`.
- L4 (2026-12-20) Checks: vitest 369; astro check 0 errors; eslint clean; e2e 120 passed (new small-screens.spec.ts), 18 project skips; re-audit at 320/360/390/768: no overflow.
- L5 (2026-12-20) User: "sí". main fast-forwarded to 1e95096 and pushed; Vercel auto-deploy (stacked tables live). Production re-audit at 320 and 390 px on all 8 pages: no horizontal overflow.
