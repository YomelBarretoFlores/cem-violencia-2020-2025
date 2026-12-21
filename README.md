# CEM violencia 2020-2025

## Requirements

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node 24 LTS and pnpm 10 (web)

## Data pipeline

Place the source file at `data/raw/Violencia_cem.xlsx`, then:

```bash
cd analysis
uv sync
uv run python -m cem.pipeline            # all stages (~10 min, models dominate)
uv run python -m cem.pipeline ingest     # Excel -> Parquet + quality/cleaning reports
uv run python -m cem.pipeline stats      # reports/stats.json
uv run python -m cem.pipeline models     # reports/models.json
uv run python -m cem.pipeline export     # web/src/data/generated/*.json (needs the reports above)
uv run pytest
```

External data and its provenance are listed in `data/external/SOURCES.md`.

## Web

Node 24 LTS (`web/.nvmrc`; Astro 7 needs Node >= 22.23) and pnpm 10.

```bash
cd web
pnpm install
pnpm dev            # http://localhost:4321
pnpm test           # Vitest: data contract, domain, components
pnpm build          # astro check + static build; an invalid artifact fails the build
pnpm test:e2e       # Playwright + axe on the built site (pnpm exec playwright install chromium once)
pnpm lint
pnpm build:geo <path to ne_10m_admin_1_states_provinces.geojson>   # regenerate the map geometry
```

## Deploy

The site is static and deployed on Vercel from the GitHub repository: every push to `main` builds `web/` (root directory `web`, Node 24, `pnpm build`) and publishes it to https://cem-violencia-2020-2025.vercel.app. Other branches get preview deployments. The build runs `astro check`, so an invalid artifact or type error stops the deploy.
