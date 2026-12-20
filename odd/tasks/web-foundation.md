# Feature: web foundation (scaffold, tokens, validated data, map geometry)

Objective: static Astro site skeleton on which the dashboard, map, report and methodology are built; artifacts validated at build time.
Branch: `feat/web-foundation` · Delivery: ask-on-risk · Runner: `pnpm test` (web/), `pnpm build`, `pnpm test:e2e`

## Specs

- S1 Stack: "usa tailwindcss si lo crees necesario, usa shadcn si lo ves conveniente, caso contrario arma los propios componentes para reutilizar. Usa pnpm como package manager." Agreed: Astro static + React islands + Tailwind v4 + D3 + Lucide; no backend ("Documentar cómo cargamos el Excel, sin backend").
- S2 Design: "no quiero que sea genérico, quiero que sea modo claro, no quiero gradientes o colores saturados, no quiero emojis, sino íconos profesionales, no quiero ruido visual, contenido muy ajustado, que organices bien cada componente, puede ser tipo bento grid". "Debe de ser completamente responsivo". Tokens and palettes from `docs/design/research.md`.
- S3 Engineering: "Quiero que sigas las buenas prácticas de deesarrollo de software, elegir un buen patrón de diseño y arquitectuira de acuerdo a este caso. Siempre verificar las implementaciones, hacer los test correspondientes". Feature-based folders, container/presentational, strict TS, Vitest, Playwright, ESLint.
- S4 Data contract: artifacts in `web/src/data/generated/` are validated with zod; a broken artifact fails the build (CONTRIBUTING data rules 2, 3, 7).
- S5 Map: "tocar un departamento en el mapa para ver su información". Peru departments geometry with a verified license; names match the CEM departments (including Callao) — tested.

## Tasks

- [x] T1 S1,S3 — scaffold web/ (Astro, React, Tailwind v4, TS strict, ESLint, Vitest, Playwright) — inline — fbdec75
- [x] T2 S2 — design tokens, base layout, reusable UI primitives — inline — 87daf02
- [x] T3 S4 — zod schemas + loaders for every artifact, tests against the real files — inline — 58bdb0f
- [x] T4 S5 — Peru departments TopoJSON (license, simplification, name-match test) — inline — bcb57d1

## Log

- L1 (2026-12-20) User request (see odd/tasks/data-pipeline.md L1) and design brief quoted in S2.
- L2 (2026-12-20) Phase A merged to main (88ede10); design research committed (2ade424). User: "Bien, continúa".
- L3 (2026-12-20) Toolchain: Astro 7.5 requires Node >= 22.23.4; installed Node 24.24 LTS with nvm next to 22.19 (default alias unchanged), pinned in web/.nvmrc. TypeScript pinned to ~6.0 because typescript-eslint 8 (<6.1) and @astrojs/check (^5 || ^6) reject TS 7. TS 6 deprecates baseUrl: paths only.
- L4 (2026-12-20) T3 evidence: zod contract rejects out-of-range codes, wrong row width, non-integer and zero cases; base and the 7 breakdown cubes each sum 798,329; forms cube exceeds it (cases_with_form); cube, population and rate departments are the same 25; 2020 is the only partial year.
- L5 (2026-12-20) T4: Natural Earth admin-1 v5.1.2 (public domain, SHA-256 recorded in data/external/SOURCES.md). "Lima Province" merged into "Lima". First build collapsed Callao to zero area (test caught it); Callao arcs now keep full detail. Winding test (0 < area < 0.04 sr) guards d3-geo ring order. 15 KB gzipped.
- L6 (2026-12-20) T2: palette.ts is the single source (hex kept for SVG/PDF export); a test checks global.css mirrors it and covers every violence type and risk level. Text tokens contrast on surface: ink 16.6, muted 7.2, subtle 5.7, accent 6.6. es-PE ICU capitalizes short months; formatter lowercases them. Astro 7 auto-backgrounds `preview` under agents; Playwright uses --ignore-lock to keep it foreground.
- L7 (2026-12-20) Checks: pnpm test 24/24, astro check 0 errors/0 warnings/0 hints, eslint clean, build OK, e2e 8/8 (desktop + Pixel 7: summary from artifacts, helpline, axe wcag2a/aa/21aa no violations, no horizontal overflow). Screenshots reviewed.
- L8 (2026-12-20) RDD assess 2ade424..9f3fa7e: risk medium, review_due false (under_budget); slice stays pending review. Next: feat/web-dashboard (pure domain, filters, KPIs, trend, breakdowns).
