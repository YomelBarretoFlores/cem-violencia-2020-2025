# CEM violencia 2020-2025

## Requirements

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node 22 and pnpm

## Data pipeline

Place the source file at `data/raw/Violencia_cem.xlsx`, then:

```bash
cd analysis
uv sync
uv run python -m cem.pipeline   # Excel -> data/processed/raw.parquet + reports/quality.json
uv run pytest
```
