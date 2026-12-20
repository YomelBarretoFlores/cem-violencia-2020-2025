# Design research and decisions

How professional public dashboards organize information, and what this site adopts.
Claims marked **(verified)** were checked against the primary source; others are recommendations.

## Information hierarchy

| Pattern | Seen in | Adopted as |
|---|---|---|
| One global filter state; clicking an element filters the rest | Vercel Analytics ([filtering](https://vercel.com/docs/analytics/filtering)) | Sticky filter bar; clicking a department or a bar sets the filter |
| Shareable URLs, working back/forward | Stripe ([design](https://docs.stripe.com/stripe-apps/design)) | Selection serialized in the URL |
| Detail on demand in a drawer, not on the canvas | Stripe | Department detail panel (side drawer desktop, bottom sheet mobile) |
| Source and "learn more" attached to each chart; chart/table toggle; data download | Our World in Data ([redesign](https://ourworldindata.org/redesigning-our-interactive-data-visualizations)) | Every card: source line, "Ver tabla", CSV |
| Chart chosen by the question (change over time, ranking, magnitude, spatial, part-to-whole) | FT Visual Vocabulary ([readme](https://github.com/Financial-Times/chart-doctor/blob/main/visual-vocabulary/README.md)) | Trend = line, ranking = sorted bars, part-to-whole = stacked bar, spatial = choropleth |

## Map

- Map rates, not counts **(verified)**: "Choropleth maps should display data as standardised rates, not absolute values" ([ONS](https://service-manual.ons.gov.uk/data-visualisation/chart-types/choropleth-maps)). The map shows rate per 100k women; counts appear beside rates.
- Five discrete classes, Jenks natural breaks, rounded break values printed in the legend **(verified, ONS)**. Breaks are fixed across years so maps stay comparable.
- With 25 departments the map is paired with a sorted bar list (ONS advises bars when areas are few).
- Single-hue sequential palette (see Palettes).

## Numbers and states

- Locale `es-PE` everywhere; counts as integers, rates with one decimal, change as signed percent plus the comparison base ("vs. mismo periodo 2024").
- Comparisons always state the months used (2020 lacks April-June).
- Distinguish "0 casos" from "sin datos" / "no recogido en ese periodo".
- Tooltips never hold information that is not also reachable by tap, keyboard or table.

## Ethical presentation

- CEM records are service data: they reflect women who reached a CEM, not prevalence. A rise can mean more reporting ([UNFPA](https://www.unfpa.org/publications/guidance-note-safe-and-ethical-management-analysis-and-sharing-gbv-service-data)). Stated on the dashboard, not only in the methodology.
- Neutral wording: "casos atendidos", "más casos registrados"; never "más peligroso". No imagery of violence, no alarm reds.
- Only aggregates are published; one sociodemographic dimension per cube.
- A quiet, persistent help link: Línea 100, free call to 100 from any phone, 24 hours, in Spanish, Quechua and Aymara **(verified,** [gob.pe](https://www.gob.pe/479-linea-100)**)**.

## Layout

Desktop, 12-column bento:

1. Header: title, data period, help link (right).
2. Sticky filters: year, department, violence type, risk level; active chips; reset.
3. KPI row (4 x 3 cols): cases, rate per 100k women, change vs same months of the previous year, share at severe risk.
4. Monthly trend (8) + plain-language summary (4).
5. Map (7) + department panel / ranked bars (5).
6. Breakdowns (4 each): type by risk, age group, bond with aggressor; top aggression forms (12).
7. Comparisons (6 + 6): years and departments on common months.
8. Footer: sources, caveats, link to methodology, report download.

Mobile: header, filter button (bottom sheet) with sticky chips, KPIs 2 x 2, trend, ranked list with map, breakdown cards, comparisons, summary, download.

## Palettes

Validated with the dataviz validator on surface `#fdfcfa` (light mode only).

| Role | Values | Validation |
|---|---|---|
| Violence type (fixed order) | Psicológica `#3b6db3`, Física `#c5603a`, Sexual `#8d58ad`, Económica `#b08a1e` | Adjacent pairs pass (CVD ΔE 19.1, normal 20.1, contrast ≥ 3:1). Fails all-pairs: use only in bars, stacks and lines, always with legend and direct labels; never on the map. |
| Risk level (ordinal) | Leve `#b3aa9e`, Moderado `#7a7064`, Severo `#3b352f` | One hue, monotone lightness, light end 2.24:1. Warm neutrals avoid alarm red and the Física terracotta. |
| Map (sequential, 5 classes) | `#86bfb4` `#5aa497` `#35857a` `#1c665d` `#0d4741` | One hue, monotone, light end 2.02:1. |

## Avoid

Raw-count choropleths, continuous color scales, dual axes, color-only encoding, tooltip-only information, alarm colors, reading service data as prevalence.

## Not verified

UN Women Women Count and the MIMP observatory layouts; the UNICEF/UNFPA/UN Women Asia-Pacific representation guidelines (to read before final copy).
