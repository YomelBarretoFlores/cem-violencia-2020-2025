# Feature: premium dashboard visuals and a separate explorer page

Objective: make the public site look like a premium dashboard (cards, indicators, icons, motion, better charts) and move the explorer to its own page so it is reachable without scrolling.
Branch: `feat/web-premium` (from `main` 2ff6844) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 User: "Se puede mejorar lo visual, más llamativo, etc." / "Mira esas imágenes de claude explore, tiene buenas tarjetas, no son genéricas, tiene buenos colores, los indicadores, íconos, las animaciones incluso, debe de ser un dashboard premium, incluso las gráficas deben de mejoarar, etc." References: Garden Planner (rounded trays on paper background, numbered serif questions, selectable option cards with icons) and Exploded View (map beside a column of stacked cards: kicker + serif italic title + subtitle; metric strip with unit; area line chart with filled lettered markers; segmented control; waypoint list with filled letter badges; crosshair texture page background).
- S2 User: "es molesto que en la pantalla inicial se deba de hacer mucho scroll hacia abajo para explorar los datos, quizás sea separalo en otra pantalla lo necesario." The explorer moves to `/explorar`; `/` keeps a short cover (headline, KPI strip, entry cards) and the data story. Old shared links `/?anio=…` redirect to `/explorar?anio=…`.
- S3 User: "ese dato de 818.3 ess correcto?, teniendo en cuenta que somos más de 30 millones de personas en el Perú?" Verified correct: 141,777 cases with known department / 17,325,148 women (INEI 2025) × 100,000 = 818.3 (rate per 100,000 women, not per total population). The rate figure must say plainly what it means, e.g. "≈ 8 de cada 1,000 mujeres".
- S4 Constraints kept from the project rules: light mode only, no gradients, no saturated colors, no emojis, Lucide icons, AA contrast, keyboard access, responsive, `prefers-reduced-motion` disables motion, no typed figures.

## Tasks

- [x] T1 S1,S4 — visual system: tokens (radius, elevation, crosshair page texture, signal accent #b4532a), Card/Stat/KPI with icon chips and units, count-up numbers, enter motion, header nav — inline — d726257
- [x] T2 S1,S4 — charts: area line chart with draw-in, filled lettered markers, end dot; bar grow transitions; map hover/selected styling; Sparkline — delegated (parallel with T1/T3, disjoint surface `src/components/charts/**`) — d726257
- [x] T3 S2,S3 — `/explorar` page with map + selection column layout, `/` short cover with entry cards, redirect of old param links, rate meaning text, e2e routes — inline — 0f8ffe5
- [x] T4 — seam check, visual review desktop/mobile, Lighthouse, merge + deploy after user decision — inline — main 7270da2

## Log

- L1 (2026-12-20) User: "[Image #3] Se puede mejorar lo visual, más llamativo, etc. Además, ese dato de 818.3 ess correcto?, teniendo en cuenta que somos más de 30 millones de personas en el Perú? [Image #4] [Image #5] [Image #6] Mira esas imágenes de claude explore, tiene buenas tarjetas, no son genéricas, tiene buenos colores, los indicadores, íconos, las animaciones incluso, debe de ser un dashboard premium, incluso las gráficas deben de mejoarar, etc. Además, es molesto que en la pantalla inicial se deba de hacer mucho scroll hacia abajo para explorar los datos, quizás sea separalo en otra pantalla lo necesario."
- L2 (2026-12-20) 818.3 recomputed from population.json + department_rates.json: women 2025 = 17,325,148; rate 818.33; ≈ 0.82% of women. Signal accent #b4532a: 4.99:1 on white, 4.86:1 on surface (AA for text in markers).
- L3 (2026-12-20) T2 writer: area line chart (fill-opacity 0.09) with draw-in, filled signal markers, hollow start / filled end dots, rounded bars on tracks with grow motion, map selected stroke #b4532a, Sparkline. Parent: sparkline domain hugs data (flat lines otherwise); single-series end label removed (overlapped the end dot).
- L4 (2026-12-20) T1/T3: tokens (radius 14/22px, shadow-card/lift, crosshair page texture, signal #b4532a, signal-soft #fcf5f1 for AA 4.62:1), IconChip, AnimatedNumber (tweens on change only, reduced motion respected), KPI cards with sparklines (monthly cases, yearly rate and severe share over complete years) and top-3 departments, lettered highlights, department metric strip, `/explorar` page (client:idle) and short `/` cover with entry tray, redirect `/?anio…` → `/explorar?…`, rate restated as "8.2 de cada 1,000 mujeres". Found and fixed a pre-existing bug: tailwind-merge dropped `text-caption` next to a text color (Delta rendered at body size) — cn now knows the custom type scale.
- L5 (2026-12-20) Checks: vitest 342 passed; astro check 0/0/0; eslint clean; build OK; e2e 115 passed, 17 project skips (axe clean on /, /explorar, /comparar, story, drawer). Lighthouse: / 100/100/100 (LCP 1.7 s); /explorar 91/100/100 (LCP 3.3 s; was 83 with client:load and heading-order 98 before the sr-only h2). Merge/deploy pending user decision.
- L6 (2026-12-20) User: "Sí, hazlo". main fast-forwarded to 7270da2 and pushed; Vercel auto-deploy. Production smoke: /explorar 200, /comparar 200, home shows "Explora el panel", /?departamento=Cusco&anio=2025 redirects to /explorar with the same filters and KPI 9,190, 0 page errors.
