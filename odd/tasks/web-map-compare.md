# Feature: department map and comparisons (years, departments, same months)

Objective: choropleth of rates by department linked to the dashboard selection, and a `/comparar` page comparing years and departments on common months.
Branch: `feat/web-map-compare` (from `feat/web-dashboard`) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 Map: "tocar un departamento en el mapa para ver su información". Choropleth of the rate per 100,000 women (never counts, docs/design/research.md "Map"), 5 classes, Jenks natural breaks with rounded break values printed in the legend, colors `MAP_SEQUENTIAL`. Breaks are computed once over all department-year rates of the complete years (2021–2025) for the current violence type and risk filters, so the map stays comparable across years. A year must be shown: with "Todos los años" the map shows the latest year and says so. The rate uses cases with known department (as `department_rates.json`). Selecting a department (click, tap, Enter/Space) sets the dashboard department filter; selecting it again clears it. Every department is focusable with an accessible name stating its rate; color is never the only encoding (values in the panel, ranked list and table).
- S2 Department panel + ranked list: next to the map, a panel for the selected department (rate, cases, women, ratio to the national rate, rank among 25; with no filters also the 95% interval from `department_rates.json`) and a sorted bar list of the 25 departments (rate, with cases beside it) that also selects a department. "Ver tabla" for the map.
- S3 Year comparison: "comparar años ... usando los mismos meses". On `/comparar`, pick two years (default the two latest) plus optional department, type and risk; compare totals and month by month only on `commonMonths` of both years, stating "Meses comparados: ..." explicitly; change in % and in cases; breakdown by violence type for both years. Partial years are flagged.
- S4 Department comparison: "comparar ... departamentos usando los mismos meses". On `/comparar`, pick up to 3 departments; yearly rate per 100,000 women 2021–2025 (complete years only; 2020 excluded and the reason stated) plus the national line, and for one chosen year the rates side by side with their 95% intervals when unfiltered. Same-year comparisons share the same months by construction; say so.
- S5 Design/engineering: same rules as web-dashboard S5 and CONTRIBUTING (pure domain test-first, presentational charts, AA, keyboard, responsive, plain-language sentences generated from figures, selection in the URL).

## Tasks

- [x] T1 S1,S2,S5 — Jenks + map domain, Choropleth component, department panel, ranked list, integration in the dashboard — delegated (parallel with T2) — a436418
- [x] T2 S3,S4,S5 — `/comparar` page: comparison domain, year and department comparison views, nav entry — delegated (parallel with T1) — 89d081b
- [x] T3 — seam check, visual review, Parquet cross-check, docs — inline — 34c127e

## Log

- L1 (2026-12-20) User request (odd/tasks/data-pipeline.md L1). User: "Bien, continúa."
- L2 (2026-12-20) Decision: the map shows rates only (ONS rule in research.md); the plan's "rate/cases" toggle becomes cases beside rates in the panel and ranked list.
- L3 (2026-12-20) Route: T1 (dashboard map) and T2 (new page) are independent units with disjoint edit surfaces, launched together (Writer trigger: parallelism; parent context also near the backstop).
- L4 (2026-12-20) T2 (writer): domain/comparison.ts + features/comparison (params in URL: a, b, departamento, tipo, riesgo, deps, anio). Deviations accepted: type/risk filter shared by both sections; per-type comparison uses own TypeBars (StackedBar in-bar label on Física #c5603a would be 4.12:1); months outside the intersection are null; only complete years in the side-by-side selector.
- L5 (2026-12-20) T1 (writer): jenks.ts (Fisher–Jenks, roundBreaks, classify), map.ts, Choropleth (paths are focusable buttons, aria-pressed, legend with rounded ranges; shapes < 160 px² get a clickable dashed ring, so Callao stays usable), MapSection (map 7 + profile/ranked list 5), BarList gained optional highlight/onSelect. map.test and mapView.test were written together with the code (no RED observed); jenks and Choropleth had RED.
- L6 (2026-12-20) T3: seam check vitest 154/154, astro check clean, eslint clean, build, e2e 44/44. Cross-check: Ayacucho 2025 rate 1,613.3, rank 1, 1.97x national, CI 1,569.9–1,657.6 (Phase A: 1,613, 1.97x); national 2025 known-department cases 141,777 = Parquet. Visual review found y tick labels clipped ("20,000" -> ",0,000"): LineChart now sizes the left margin from the widest tick; regression test RED on old code, GREEN on fix (34c127e). Final: vitest 155/155, e2e 44/44.
