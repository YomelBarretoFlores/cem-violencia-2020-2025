# Feature: presentation redesign (headline, data story, improved explorer)

Objective: make the public site say what the data shows before asking the reader to filter: a generated headline, a short data story, and a clearer explorer panel.
Branch: `feat/web-presentation` (from `main`) · Delivery: ask-on-risk · Runner: `pnpm test`, `pnpm build`, `pnpm test:e2e` (web/, `export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH`)

## Specs

- S1 User request: "Bien, pero se puede mejorar mucho. Más que todo el cómo se presenta la información." Approved direction (user: "Sí, apruebo la dirección completa"): cover headline + "Lo que dicen los datos" story + improved explorer + visual system.
- S2 Cover (top of `/`): visible h1, one lead sentence generated from the data (latest year, cases, change vs previous year on common months, department with the highest rate), the period, the caveat "casos atendidos, no prevalencia" next to the figure, and the data date. No typed figures.
- S3 Data story "Lo que dicen los datos": 5 short chapters, each = kicker + finding headline generated from data + 1–2 sentences + one annotated chart; chart beside the text on desktop (sticky), stacked on mobile; numbered chapter index. Chapters: (1) evolution 2020–2025 with the 2020 gap and the low Jul–Sep 2020 annotated; (2) violence type and risk; (3) who: age group and bond with the aggressor; (4) where: rate map; (5) aggression forms. One accent on the focal mark, the rest muted; values printed on marks. Fixed to the national picture of the latest complete year (story is not filtered).
- S4 Explorer ("Explora los datos", the current panel improved): finding-style card headings; KPI cards with signed change + comparison period and comparison with the national rate; mobile filters behind a "Filtros" button (sheet/drawer) with active chips always visible; downloads moved to a secondary place; long lists show top 5 with "Ver todas"; definitions in closed `<details>`; skeleton placeholders with min-height while loading; "Fuente y actualización" line.
- S5 Visual system: serif (Source Serif 4, OFL, self-hosted) for h1/headlines and big numbers, Inter for the rest; type scale tokens (caption/body/heading/title); accent + muted rule for charts; keep the validated palette; light mode only, no gradients/emojis, Lucide icons, AA, keyboard, responsive (first data visible on the first mobile screen).
- S6 Bug: the map is clipped at wide desktop widths (seen at 1440 px).
- S7 References: patterns (not code) from the claude.ai Explore "Team Zine" artifact (kicker + finding headline + lead with key numbers emphasized; muted bars with one accent bar and printed values; tabs to switch metric; numbered contents) and from the official "Data" artifact type design defaults (lead sentence from data, finding headings, caveats beside figures, data date line, skeleton states, direct labels). Added by the user (L4): "Garden Planner" (numbered steps phrased as serif questions; map legend as selectable class chips; selected-item card with big serif name + key fact; collapsible Sources at the foot; rounded panels on paper background) and "Exploded View" (metric strip with small-caps label, big number and smaller unit; line chart with lettered markers A–D linked to a list below; segmented control; kicker + serif title + subtitle). No 3D, light mode only.

## Tasks

- [ ] T1 S5,S6 — visual system: fonts and type tokens, KPI card anatomy (change + comparison), chart accent/muted + printed values + skeleton states, map clipping fix — delegated
- [ ] T2 S2,S3 — cover headline + data story (pure `story` domain generating headlines/sentences from data, chapter layout with sticky chart, annotations) — delegated (parallel with T3, after T1)
- [ ] T3 S4 — explorer improvements (mobile filter drawer, downloads placement, top-5 lists, finding headings, details definitions, source/date line) — delegated (parallel with T2, after T1)
- [ ] T4 — seam check, visual review desktop/mobile, Lighthouse, cross-check figures, deploy via push — inline

## Log

- L1 (2026-12-20) User: "Bien, pero se puede mejorar mucho. Más que todo el cómo se presenta la información. https://cem-violencia-2020-2025.vercel.app/ Puedes revisar en el navegador, etc. Además, si es posible revisa claude explore, https://claude.ai/explore Puede que haya algunos artefactos que puedas tomar, modificarlos y usarlos a nuestro favor para preseentar los datos."
- L2 (2026-12-20) Review of the live site: no headline (lands on selects); on mobile data starts after ~2 screens; "En pocas palabras" repeats KPIs; descriptive not finding headings; 2020 gap unexplained in the chart; flat visual weight; map clipped at 1440 px; forms list half a page; downloads above figures.
- L3 (2026-12-20) User: "Sí, apruebo la dirección completa. Y ya conecté en mi navegador para que revises claude explore". Explore reviewed in the user's Chrome: categories are team/creative/personal tools, learning, places, games — no data dashboards. Useful patterns from "Team Zine" (Anthropic staff, remixable) listed in S7; we adapt patterns, not other authors' code. Installed @fontsource-variable/source-serif-4.
- L4 (2026-12-20) User shared screenshots of "Garden Planner" (Josefina, Anthropic) and "Exploded View" (Felix Rieseberg, Anthropic): "esos no servirían?, si quieres investigar nuevamente revisa en el navegador". Accepted as pattern sources (S7); forwarded to the T1 writer: Stat unit, lettered annotations + AnnotationList, SegmentedControl, legend class chips, FeatureCard.
