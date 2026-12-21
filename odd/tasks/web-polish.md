# Feature: polish — sticky filters, custom selects, color, map

Objective: fix the sticky filter bar, replace native selects with a custom accessible select, add color across the dashboard and retouch the map.
Branch: `feat/web-polish` (from `main` 86f4a27) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 User: "me gusta, solo como ves los filtros se ven mal cuando me desplazo." The sticky filter bar slides under the sticky header (cut off). It must stick below the header, fully visible, with a clean surface.
- S2 User: "Además, dale unos retoques, el mapa también."
- S3 User: "veo que usas selects nativos, no quiero que sean nativos." Every select (panel filters, mobile drawer, comparison page) becomes a custom select: accessible (APG select-only combobox: role combobox + listbox, keyboard Arrow/Home/End/Enter/Space/Escape/typeahead, click outside closes), styled like the rest of the system.
- S4 User: "se ve todo gris, te dije que agregaras colores, por ejemplo en las imágenes que te mostré tenían verde, etc". Add muted but clearly colored hues (greens like Garden Planner, blue, ochre, terracotta) to cards, icon chips, bars, risk scale and map; keep AA, no gradients, no emojis, light mode.

## Tasks

- [x] T1 S3 — custom Select component + migrate FilterFields, comparison Field, unit and e2e tests — delegated (parallel with T2, disjoint surface) — e88b1ce
- [x] T2 S1,S2,S4 — sticky filter fix, color palette (accent green, multi-tone chips, colored muted bars, warm risk scale, multi-hue sequential map), map card retouch — inline — b12126c
- [x] T3 — seam check, visual review, Lighthouse, merge + deploy after user decision — main 929daca

## Log

- L1 (2026-12-20) User: "[Image #7] me gusta, solo como ves los filtros se ven mal cuando me desplazo. Además, dale unos retoques, el mapa también. Y por último, veo que usas selects nativos, no quiero que sean nativos. Y además, se ve todo gris, te dije que agregaras colores, por ejemplo en las imágenes que te mostré tenían verde, etc [Image #8] [Image #9] [Image #10]"
- L2 (2026-12-20) T1 (e88b1ce): Select (APG select-only combobox, portaled fixed listbox, flips up, typeahead, Escape stops propagation in the drawer), e2e `choose` helper. Writer wrote select tests alongside the component (no RED run recorded).
- L3 (2026-12-20) T2 (b12126c): accent green #2d6a4f; blue #2f5f9e, ochre #8a5d0f, signal #b4532a chips and KPI top bars (AA ≥5:1 on soft bgs); muted bars sage #a9c7b3; risk Leve #e6c98d / Moderado #cc8547 / Severo #9c3f22; map sand→forest multi-hue, OKLab L 0.90→0.43 monotonic; aggression-form bars take their violence-type color (BarList item color, tested); map: tinted panel, drop shadow, hover/selected callout, selected pin, pill legend. Sticky filters: header publishes --header-h (ResizeObserver), bar sticks at that offset with an opaque page backdrop; e2e guard RED without the fix, GREEN with it.
- L4 (2026-12-20) Checks: vitest 352; astro check 0/0/0; eslint clean; e2e 116 passed + new sticky test; Lighthouse / 100/100/100, /explorar 97/100/100, /comparar 94/100/100. Merge/deploy pending user decision.
- L5 (2026-12-20) User: "Sí, hazlo". main fast-forwarded to 929daca and pushed; Vercel auto-deploy. Production smoke on /explorar: 0 native selects, custom combobox picks Cusco → KPI 9,190, filters stick below the header after scrolling, 0 page errors.
