# CEM violence 2020-2025

Public dashboard plus technical section over the CEM violence records (2020-2025).
`analysis/` (Python, uv) produces every number; `web/` (Astro, React, D3, pnpm) only displays them.

## Data rules

1. `data/raw/Violencia_cem.xlsx` is never modified. Everything derives from it through `uv run python -m cem.pipeline`.
2. No figure in the UI is hardcoded: every number comes from a pipeline artifact.
3. Totals sum `cases` (`Cantidad de casos`), never count rows.
4. Year comparisons use only months present in every compared year (2020 lacks April-June).
5. "Sin información" is shown as its own category in public figures, never imputed. "No recogida en esta versión" marks a variable not collected that period: never imputed, excluded from comparisons that span it.
6. Imputation, if any, lives inside model pipelines and is fitted on training folds only.
7. The public site publishes aggregates only, never row-level records.

## Engineering rules

- Code, identifiers, comments and commits in English; UI copy in neutral Spanish.
- Comments explain why, not what. Keep them short.
- Test first: observe a failing test, then implement. A task is done only when its tests pass.
- Python: `uv run pytest`, `uv run ruff check .`, `uv run ruff format .` inside `analysis/`.
- Web: pnpm, TypeScript strict, Vitest for domain logic, Playwright for main flows.
- Pure functions for transformations and domain logic; I/O stays at the edges (`pipeline.py`, page loaders).
- Conventional Commits, small and focused. No co-author or AI attribution lines.

## Design rules

- Light mode only. No gradients, no saturated colors, no emojis; Lucide icons.
- Dense, low-noise bento layout; fully responsive (mobile first).
- WCAG AA contrast, color-blind-safe palette, color is never the only encoding, map usable by keyboard.
