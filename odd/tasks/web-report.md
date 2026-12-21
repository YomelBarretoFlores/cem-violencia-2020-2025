# Feature: downloadable report (PDF + CSV of the current selection)

Objective: let the public download what they are looking at, generated in the browser from the same figures and SVG charts.
Branch: `feat/web-report-methodology` (shared with web-methodology; independent units) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, Node 24)

## Specs

- S1 Report: "descargar un reporte". A "Descargar reporte" action on the dashboard produces a PDF of the current selection: title, scope and period, filters applied, the four KPIs with their context lines, the plain-language sentences, the monthly trend and the map as vector charts (svg2pdf reusing the rendered SVG), the breakdowns as tables, the months used in comparisons, sources, the "casos atendidos, no prevalencia" caveat, the Línea 100 and the generation date. File name `cem-violencia-<scope>-<fecha>.pdf`.
- S2 CSV: "Descargar datos (CSV)" with the base cube rows matching the selection (year, month, department, violence type, risk, cases), UTF-8 with BOM, header in Spanish, comma separator, numbers without grouping.
- S3 Rules: no figure computed differently from the panel (reuse the dashboard view model); jsPDF and svg2pdf are loaded only when the user asks for the PDF (dynamic import, initial bundle unchanged); keyboard accessible, status message while generating and on error.

## Tasks

- [ ] T1 S1–S3 — report model + CSV (pure, test-first), PDF builder, download actions in the dashboard, e2e download checks — delegated (parallel with web-methodology T1)

## Log

- L1 (2026-12-20) User request (odd/tasks/data-pipeline.md L1): "... y descargar un reporte." User: "Bien, continúa."
- L2 (2026-12-20) Installed jspdf 4.2.1 and svg2pdf.js 2.9.0 (peer jspdf ^4 OK). One branch for report and methodology: disjoint edit surfaces, built in parallel.
