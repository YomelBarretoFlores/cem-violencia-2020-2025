# UI primitives

Presentational, light mode only. Tokens live in `src/styles/global.css` (`@theme`).

**Type scale** (Tailwind utilities): `text-caption` 12px · `text-body` 14px · `text-heading` 17px · `text-finding` 18–22px (serif card headlines) · `text-title` 24–40px (serif) · `display-number` (serif, 28–44px, tabular, `nowrap`; shrinks via clamp, never wraps). Serif (`font-serif`) only for h1, finding headlines and big numbers; Inter elsewhere.

| Component | Props |
|---|---|
| `Kicker` | `children` |
| `FindingHeading` | `kicker?, title, lead?, as?: h1\|h2\|h3 (h2), size?: "title"\|"finding", id?` — wrap key numbers in `<Emphasis>` |
| `Delta` | `change` (fraction), `reference` ("2024 (ene–dic)") — icon + words, neutral ink; flat below 1%; never green/red |
| `Stat` | `label, value, unit?, delta?, comparison?, context?, size?: "display"\|"text"` |
| `Skeleton` | `minHeight?, label?` — pulse only under `motion-safe` |
| `Details` | `summary, children` — closed `<details>` |
| `SegmentedControl` | `options: {id,label}[], value, onChange, ariaLabel` — aria-pressed buttons, arrows move |
| `FeatureCard` | `kicker?, title, fact?, children` — region named by its serif title |
| `AnnotationList` | `items: {marker,title,note?}[]` — pairs with `LineChart` annotations that set `marker` |
| `Card` | `title, kicker?, finding?, description?, actions?, footer?` |

## Charts (`components/charts`)

- `BarList`: `accent?: "first"\|"highlight"\|"none"` (omit = legacy all-accent), `limit?` (adds "Ver todas (N)"), values printed at the bar end.
- `ColumnCompare`: `items, formatValue, ariaLabel, highlight?, tabs?, activeTab?, onTabChange?`.
- `LineChart`: `annotations?: {x,label,align?,marker?}[]`, `bands?: {from,to,label}[]`.
- `ChartFrame`: `kicker?, finding?, loading?, minHeight?`.
- `Choropleth`: legend classes are toggle buttons that dim the other departments.
