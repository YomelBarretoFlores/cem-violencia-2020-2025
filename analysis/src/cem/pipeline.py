import json
import sys
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import Path

import polars as pl

from cem import clean, export, population, quality, stats
from cem.ingest import read_excel
from cem.modeling import ModelingConfig, build_report
from cem.schema import UNKNOWN

REPO_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Paths:
    source: Path = REPO_ROOT / "data" / "raw" / "Violencia_cem.xlsx"
    root: Path = REPO_ROOT

    @property
    def raw_parquet(self) -> Path:
        return self.root / "data" / "processed" / "raw.parquet"

    @property
    def clean_parquet(self) -> Path:
        return self.root / "data" / "processed" / "clean.parquet"

    @property
    def quality_report(self) -> Path:
        return self.root / "reports" / "quality.json"

    @property
    def cleaning_report(self) -> Path:
        return self.root / "reports" / "cleaning.json"

    @property
    def stats_report(self) -> Path:
        return self.root / "reports" / "stats.json"

    @property
    def models_report(self) -> Path:
        return self.root / "reports" / "models.json"

    @property
    def inei_population(self) -> Path:
        return self.root / "data" / "external" / "inei_population_department_sex.xlsx"

    @property
    def web_data(self) -> Path:
        return self.root / "web" / "src" / "data" / "generated"


def ingest_stage(paths: Paths, log: Callable[[str], None]) -> None:
    df = read_excel(paths.source)
    log(f"ingest: {df.height:,} rows x {df.width} cols")

    paths.raw_parquet.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(paths.raw_parquet, compression="zstd")
    log(f"raw parquet: {paths.raw_parquet.stat().st_size / 1e6:.1f} MB")

    _write_json(paths.quality_report, quality.build_report(df))
    log(f"quality report: {paths.quality_report}")

    cleaned = clean.clean(df)
    cleaned.write_parquet(paths.clean_parquet, compression="zstd")
    _write_json(
        paths.cleaning_report,
        {
            "rows_before": df.height,
            "rows_after": cleaned.height,
            "cases_before": int(df["cases"].sum()),
            "cases_after": int(cleaned["cases"].sum()),
            "dropped_columns": clean.DROPPED_COLUMNS,
            "changed_values": clean.changes(df, cleaned),
            "categories": quality.categories(cleaned),
        },
    )
    log(f"clean parquet: {cleaned.height:,} rows x {cleaned.width} cols")


def stats_stage(paths: Paths, log: Callable[[str], None]) -> None:
    df = pl.read_parquet(paths.clean_parquet)
    _write_json(paths.stats_report, stats.build_report(df))
    log(f"stats report: {paths.stats_report}")


def models_stage(
    paths: Paths, log: Callable[[str], None], config: ModelingConfig | None = None
) -> None:
    df = pl.read_parquet(paths.clean_parquet)
    _write_json(paths.models_report, build_report(df, config or ModelingConfig(), log))
    log(f"models report: {paths.models_report}")


def export_stage(paths: Paths, log: Callable[[str], None]) -> None:
    df = pl.read_parquet(paths.clean_parquet)
    years = sorted(df["year"].unique().to_list())
    women = population.read_inei(paths.inei_population, years=years)
    artifacts = export.build_artifacts(df, women)

    known = df.filter(pl.col("department") != UNKNOWN)
    rates = population.department_rates(known, women)
    months = artifacts["manifest"]["months_by_year"]
    artifacts["department_rates"] = {
        "excluded_unknown_department_cases": df.height - known.height,
        "partial_years": [int(y) for y, m in months.items() if len(m) < 12],
        "rows": rates.to_dicts(),
    }
    for name, report in [
        ("quality", paths.quality_report),
        ("cleaning", paths.cleaning_report),
        ("stats", paths.stats_report),
        ("models", paths.models_report),
    ]:
        artifacts[f"methodology_{name}"] = json.loads(report.read_text(encoding="utf-8"))

    paths.web_data.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, payload in artifacts.items():
        target = paths.web_data / f"{name}.json"
        _write_json(target, payload, compact=True)
        total += target.stat().st_size
    log(f"export: {len(artifacts)} artifacts, {total / 1e6:.2f} MB -> {paths.web_data}")


STAGES: dict[str, Callable[[Paths, Callable[[str], None]], None]] = {
    "ingest": ingest_stage,
    "stats": stats_stage,
    "models": models_stage,
    "export": export_stage,
}


def run(paths: Paths, stages: Iterable[str] = STAGES) -> None:
    selected = list(stages)
    unknown = [s for s in selected if s not in STAGES]
    if unknown:
        raise ValueError(f"Unknown stage: {', '.join(unknown)}")

    start = time.perf_counter()

    def log(message: str) -> None:
        print(f"[{time.perf_counter() - start:6.1f}s] {message}", flush=True)

    for name in selected:
        STAGES[name](paths, log)


def _write_json(path: Path, payload: dict, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    layout = {"separators": (",", ":")} if compact else {"indent": 2}
    # allow_nan=False: NaN is not valid JSON and would break the web build.
    text = json.dumps(payload, ensure_ascii=False, allow_nan=False, **layout)
    path.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    run(Paths(), sys.argv[1:] or STAGES)
