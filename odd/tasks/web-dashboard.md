# Feature: public dashboard (filters, KPIs, trend, breakdowns, plain-language summary)

Objective: the public panel on `/` where every figure, chart and table follows the selection; pure domain logic tested first.
Branch: `feat/web-dashboard` (from `feat/web-foundation`) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, Node 24: `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 Filters: "El público debe poder elegir año, departamento, tipo de violencia y nivel de riesgo". One value or "Todos" per filter; default = latest year, everything else "Todos". The selection lives in the URL query (shareable); invalid values are ignored.
- S2 Reactive figures: "ver cifras, tablas y gráficos que cambien con su selección". KPI row: cases; rate per 100,000 women (single year only; cases with known department over INEI women of the selected department or the country, consistent with `department_rates.json`); change vs the previous year on the months both years have ("comparar años ... usando los mismos meses", CONTRIBUTING rule 4), naming the months used; share at Severo risk (ignores the risk filter, stated in the card).
- S3 Charts: monthly trend 2020–2025 (gaps for months without data, never interpolated; selected year highlighted); violence type by risk (stacked); age group; bond with aggressor; top 10 aggression forms (counts cases with each form; a case can have several). Every chart has "Ver tabla" with the same numbers. Colors from `src/styles/palette.ts`; violence-type colors only with legend + direct labels.
- S4 Plain language: "leer explicaciones sencillas de los resultados". Template sentences built from the computed figures only, never hand-written numbers (CONTRIBUTING rule 2); service records, not prevalence.
- S5 Design (from web-foundation S2): light mode, bento, dense, responsive, Lucide icons, no emojis, AA contrast, keyboard usable.

## Tasks

- [x] T1 S1,S2,S4 — pure domain `src/domain/` (selection<->URL, cube index/filter/aggregate, common months, year comparison, rates, monthly series, insights) + `src/lib/format.ts` additions — delegated (parallel with T2) — 67b7063
- [x] T2 S3,S5 — presentational SVG charts `src/components/charts/` (LineChart, StackedBarChart, BarList, Legend, DataTable, useElementWidth) — delegated (parallel with T1) — 9e4d05d
- [x] T3 S1–S5 — dashboard container + filters + cards on `/`, lazy breakdown cubes, URL sync, e2e — inline — 647b76a

## Log

- L1 (2026-12-20) User request (odd/tasks/data-pipeline.md L1): "El público debe poder elegir año, departamento, tipo de violencia y nivel de riesgo; ver cifras, tablas y gráficos que cambien con su selección; tocar un departamento en el mapa para ver su información; comparar años y departamentos usando los mismos meses; leer explicaciones sencillas de los resultados y descargar un reporte." Map, comparisons and report are later features.
- L2 (2026-12-20) Route: T1 and T2 are independent units with disjoint edit surfaces (domain vs charts), each several files with tests, launched together (Writer trigger: parallelism). T3 integrates inline.
- L3 (2026-12-20) Fact: `department_rates.json` national_rate excludes unknown-department cases (2025: 818.33 per 100k = 141,778 / 17,325,148), so the KPI rate does the same.
- L4 (2026-12-20) T1 (writer): 9 domain modules + tests, 57 tests, RED observed on all new files; selectionRate matches department_rates national and Ayacucho 2025 to 1e-9; monthlySeries keeps Apr–Jun 2020 null. es-PE percent has no space ("28%"); charts now use the same formatPercent.
- L5 (2026-12-20) T2 (writer): LineChart (gaps, keyboard tooltip, highlight band), StackedBarChart (HTML), BarList, Legend, DataTable, ChartFrame (Ver tabla/Ver gráfico, aria-pressed), useElementWidth; 10 tests. The dataviz skill path given to the writer did not exist; palette was already validated, marks follow the brief.
- L6 (2026-12-20) Cross-check vs data/processed/clean.parquet: Cusco 2025 = 9,190 cases, Severo 17.4% (panel 9,190 / 17%). Data finding (real, not a bug): Cusco 2020 Aug 160, Sep 3 cases; national Jul–Sep 2020 = 4,862 / 4,101 / 6,360 vs ~15,000 other months. To document in methodology (registration disruption).
- L7 (2026-12-20) T3 inline: viewModel (pure, 8 tests), useSelection (URL as store via useSyncExternalStore; server renders default), useCube (lazy cubes), FilterBar (native selects, chips, reset; sticky on lg only), KpiRow, Breakdowns, Dashboard on /. Removed duplicate legend. Checks: vitest 96/96, astro check 0/0/0, eslint clean, build OK, e2e 16/16 (desktop + Pixel 7, axe clean). Initial JS+CSS ≈ 195 KB gzipped; forms cube (137 KB gz) lazy. Known limit: a change made before hydration is ignored (e2e waits for hydration).
