# Feature: traffic-light department map, top-10 table with yearly change, formal filter labels

Objective: in the Panel, classify departments by rate per 100,000 women into high/medium/low with traffic-light colors, list the top 10 with their change versus the previous year on the same months, and use formal filter labels.
Branch: `feat/web-map-semaphore` (from `main` 458cb2a) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 Request (relayed by the user): "En el Panel, mejora la vista del mapa departamental. Usa colores de semáforo para los niveles de riesgo: rojo = alto, amarillo = intermedio y verde = bajo." Agreed definition (user: "La tasa de casos por 100, 000 mujeres."): the level is the rate per 100,000 women compared with the national rate of the same selection. Assumption (parent decision, documented on the page): alta = at least 20% above the national rate and its 95% interval above it; baja = at least 20% below and its interval below; media = otherwise. Map wording says "tasa alta / media / baja", not "riesgo", because "Nivel de riesgo" is the CEM per-case variable. Colors validated for color blindness (red #b3372b, amber #e2ad35, green #4f9a6a; all-pairs CVD ΔE ≥ 10.6) plus the level written in the callout, legend and table.
- S2 Request: "Coloca al lado una tabla con los 10 departamentos de mayor a menor riesgo, con dos columnas: Departamento y Variación respecto al año anterior." Agreed with the user: three columns (Departamento, Tasa, Variación) so the order is visible; variation of the rate.
- S3 Request: "Indica claramente en el título qué años se comparan y usa los mismos meses en ambos periodos." Title names both years and the common months (e.g. "2025 frente a 2024 (ene–dic)"; 2021 vs 2020 uses ene–mar and jul–dic). With "Todos los años", the latest year is compared with the previous one; the first year has no comparison.
- S4 Request: "Cambiar los textos informales de los filtros, como “¿Qué año?” y “¿Dónde?” yMantén los filtros con etiquetas formales: Año de atención, Departamento, Tipo de violencia y Nivel de riesgo".
- S5 Agreed cautions (user: "Sí, hazlo."): rates with fewer than 20 cases are marked "pocos casos" (neutral fill, not colored as a level); the table notes that close rates at the top may not differ statistically.

## Tasks

- [x] T1 S1,S2,S3,S5 — domain (Poisson interval, rate level, yearly change on common months), map categories + table — inline — 7f3a58e
- [x] T2 S4 — formal filter labels in panel, drawer and tests — inline — cb243c4
- [x] T3 — checks, visual review, merge + deploy after user decision — main c9ce564

## Log

- L1 (2026-12-20) User relayed: "Me han pedido esto: En el Panel, mejora la vista del mapa departamental. Usa colores de semáforo para los niveles de riesgo: rojo = alto, amarillo = intermedio y verde = bajo. Coloca al lado una tabla con los 10 departamentos de mayor a menor riesgo, con dos columnas: Departamento y Variación respecto al año anterior. Indica claramente en el título qué años se comparan y usa los mismos meses en ambos periodos. Cambiar los textos informales de los filtros, como “¿Qué año?” y “¿Dónde?” yMantén los filtros con etiquetas formales: Año de atención, Departamento, Tipo de violencia y Nivel de riesgo :: Es correcto?"
- L2 (2026-12-20) Review given: labels OK; same-month comparison already supported; "riesgo" undefined per department, green reads as "safe", red/green CVD, 3 classes need cut points, table needs the ranking metric. User: "La tasa de casos por 100, 000 mujeres." then asked about small departments; verified 2025: only Madre de Dios (89,110 women, 1,231 cases, ±5.6%) and Moquegua (94,749, 1,454, ±5.2%) are under 100,000 women; precision depends on cases. User: "Sí, hazlo."
- L3 (2026-12-20) Cut points simulated on published 2021/2023/2025 rates: ±20% + interval gives 2025 alta 14 / media 5 / baja 6 (national is pulled down by Lima). 
- L4 (2026-12-20) T1 (7f3a58e): domain/semaphore.ts (Byar Poisson interval matches the published exact CIs to 0.5 per 100k; rateLevel; departmentChanges on common months, rate change = rate_t/rate_t-1 − 1 with each year's population), map view levels/top/comparison, Choropleth categorical mode (legend chips by level, level in aria-label and callout), top-10 table (Departamento with level dot+label, Tasa, Variación with arrow + words for screen readers, no good/bad colors), rule stated under the map. RED observed for the domain and choropleth tests before implementation. Fixed a 52px overflow at 320px (table-fixed, level label stacked under the name on mobile).
- L5 (2026-12-20) T2 (cb243c4): labels "Año de atención", "Departamento", "Tipo de violencia", "Nivel de riesgo"; step badges removed. Tests switched to the new names first (5 RED in FilterDrawer.test), then GREEN.
- L6 (2026-12-20) Checks: vitest 367; astro check 0/0/0; eslint clean; e2e 116 passed, 18 project skips; Lighthouse /explorar 98/100/100. Merge/deploy pending user decision.
- L7 (2026-12-20) User: "Sí, hazlo." main fast-forwarded to c9ce564 and pushed; Vercel auto-deploy. Production smoke: formal labels shown, legend Tasa alta/media/baja/Pocos casos, table "Tasa 2025 y variación frente a 2024 (ene–dic)" with 10 rows + header, 2021 table titled "frente a 2020 (ene–mar y jul–dic)", 0 page errors.
