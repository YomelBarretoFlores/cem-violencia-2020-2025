# Feature: downloadable report (PDF + CSV of the current selection)

Objective: let the public download what they are looking at, generated in the browser from the same figures and SVG charts.
Branch: `feat/web-report-methodology` (shared with web-methodology; independent units) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, Node 24)

## Specs

- S1 Report: "descargar un reporte". A "Descargar reporte" action on the dashboard produces a PDF of the current selection: title, scope and period, filters applied, the four KPIs with their context lines, the plain-language sentences, the monthly trend and the map as vector charts (svg2pdf reusing the rendered SVG), the breakdowns as tables, the months used in comparisons, sources, the "casos atendidos, no prevalencia" caveat, the Línea 100 and the generation date. File name `cem-violencia-<scope>-<fecha>.pdf`.
- S2 CSV: "Descargar datos (CSV)" with the base cube rows matching the selection (year, month, department, violence type, risk, cases), UTF-8 with BOM, header in Spanish, comma separator, numbers without grouping.
- S3 Rules: no figure computed differently from the panel (reuse the dashboard view model); jsPDF and svg2pdf are loaded only when the user asks for the PDF (dynamic import, initial bundle unchanged); keyboard accessible, status message while generating and on error.

## Tasks

- [x] T1 S1–S3 — report model + CSV (pure, test-first), PDF builder, download actions in the dashboard, e2e download checks — delegated (parallel with web-methodology T1) — f26704b, 08ba3d0

## Log

- L1 (2026-12-20) User request (odd/tasks/data-pipeline.md L1): "... y descargar un reporte." User: "Bien, continúa."
- L2 (2026-12-20) Installed jspdf 4.2.1 and svg2pdf.js 2.9.0 (peer jspdf ^4 OK). One branch for report and methodology: disjoint edit surfaces, built in parallel.
- L3 (2026-12-20) T1 (writer): csv.ts, reportModel.ts (sync, takes loaded cubes), pdf.ts (dynamic jspdf + svg2pdf, pdfSafe for glyphs outside WinAnsi), ReportActions in a toolbar above the KPIs. RED observed on the 3 test files. PDF for Cusco 2025: 3 pages, 83 KB, KPIs 9,190 / 1,325.1 / +0.3% / 17%, accents correct, trend and map as vectors. Bundle: Dashboard chunk 24.1 -> 26.3 KB gz; jspdf (127 KB gz) and svg2pdf (25 KB gz) load only on click (e2e asserts no jspdf request before the click). CSV Cusco 2025 sums 9,190. Known limit: a chart switched to "Ver tabla" is not in the DOM, so the PDF notes it was not visible.
- L4 (2026-12-20) Seam (08ba3d0): the breakdown distribution duplicated in reportModel and Breakdowns moved to domain/distribution.ts (tests); glob no longer re-imports cube_base; chunk warning limit 700 kB for the lazy forms cube. vitest 227/227, astro check clean, eslint clean, build without warnings, e2e 78/78.
- L5 (2026-12-20) Lighthouse (mobile, simulated): / 86 perf (LCP 3.8 s: Lantern counted the ~230 KB of island scripts requested before the observed LCP at 100 ms; no hydration errors, layout identical with/without JS) -> `client:idle` -> 97/98 perf, LCP 2.1 s, TBT 110–150 ms. /comparar 96, /metodologia/estadistica 100. Accessibility 100 and best practices 100 on all three. e2e still 78/78.
