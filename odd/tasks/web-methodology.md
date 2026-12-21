# Feature: technical section (methodology pages)

Objective: separate technical section explaining how the data were loaded, checked, prepared and analysed, fed only by the pipeline artifacts.
Branch: `feat/web-report-methodology` · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, Node 24)

## Specs

- S1 Scope (user, verbatim): "En un apartado técnico separado dejemos la carga del archivo y revisión de errores o datos faltantes, cómo preparamos la base, las pruebas estadísticas y la comparación de KNN con los demás modelos, incluyendo sus resultados y limitaciones. Así, el público consulta información clara y nosotros tenemos el respaldo para explicar cómo la obtuvimos." Loading is documented, no backend ("Documentar cómo cargamos el Excel, sin backend").
- S2 Pages under `/metodologia/`: `datos` (source file, Excel → Parquet, quality review: nulls, sentinels by year, constant columns, duplicates, case variants, consistency checks, months by year incl. the 2020 gap and the very low Jul–Sep 2020 registrations), `preparacion` (dropped columns and why, recodings with counts, no imputation in public figures, "Sin información" kept, "No recogida en esta versión"), `estadistica` (each test with its assumptions checked and result: chi-square + adjusted residuals + bias-corrected Cramér's V + Holm, age by risk with the ANOVA/Welch/Kruskal decision, Kendall tau-b, risk by year, yearly counts Poisson→negative binomial with dispersion and IRR CIs, 2020 sensitivity, effect sizes interpreted), `modelos` (Y = nivel de riesgo, features and exclusions with reasons, missing data, tuning, assumptions per model, out-of-time 2025 test metrics, comparisons vs KNN with bootstrap CIs and Nadeau–Bengio, importances, interpretation), `limitaciones` (service records not prevalence, repeated women, form changes, 2020, model reproduces staff assessment and must not decide individual cases, etc.).
- S3 Every figure comes from `methodology_*.json`, `manifest.json` or the cubes (CONTRIBUTING rule 2): narrowed zod schemas per page; a broken artifact fails the build. Explanations in clear neutral Spanish, technical but readable; tables for numbers.
- S4 Design/engineering as in the other features: static Astro pages (no unnecessary JS), side navigation between the 5 pages, light, dense, AA, responsive; nav entry "Metodología"; footer link.

## Tasks

- [x] T1 S1–S4 — narrowed schemas + 5 static pages + nav/footer + tests (schemas against real artifacts, e2e smoke/axe per page) — delegated (parallel with web-report T1) — 9bf5c98, 08ba3d0

## Log

- L1 (2026-12-20) User request (odd/tasks/data-pipeline.md L1) quoted in S1. User: "Bien, continúa."
- L2 (2026-12-20) Data finding to document (web-dashboard L6): national Jul–Sep 2020 = 4,862 / 4,101 / 6,360 cases vs ~15,000 in other months; Cusco Sep 2020 = 3. Must be computed from the cube, not typed.
- L3 (2026-12-20) T1 (writer, resumed once after an auth interruption): narrowed zod schemas (5 broken samples rejected), helpers per page with tests (RED observed), 6 pages (index redirects to datos), SideNav, AssumptionTable (icon + Cumple / No cumple / No verificable; row independence "No verificable": no person id), header marks Metodología for /metodologia/*, footer link, nav wraps (fixed a 38 px overflow at 320 px). Gaps in the JSON: file sizes and sheet name (static text), statistical thresholds mirrored from analysis/src/cem/stats.py as constants, model limitations and exclusion reasons are English in the JSON and translated statically with a length guard that fails the build if the pipeline adds one. Correction to L2: other 2021 months are ~12,000, the page uses computed 2020/2021 shares (32%–50%).
- L4 (2026-12-20) Visual review: fixed a missing space in the chi-square summary (08ba3d0). Cramér V values match Phase A (0.195 type, 0.146 department).
