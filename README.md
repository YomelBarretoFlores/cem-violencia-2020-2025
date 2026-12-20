# CEM violencia 2020-2025

## Requirements

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node 22 and pnpm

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
