import json
import time
from dataclasses import dataclass
from pathlib import Path

from cem import clean, quality
from cem.ingest import read_excel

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


def run(paths: Paths) -> None:
    start = time.perf_counter()
    df = read_excel(paths.source)
    _log(f"ingest: {df.height:,} rows x {df.width} cols", start)

    paths.raw_parquet.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(paths.raw_parquet, compression="zstd")
    _log(f"raw parquet: {paths.raw_parquet.stat().st_size / 1e6:.1f} MB", start)

    _write_json(paths.quality_report, quality.build_report(df))
    _log(f"quality report: {paths.quality_report}", start)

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
    _log(f"clean parquet: {cleaned.height:,} rows x {cleaned.width} cols", start)


def _write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def _log(message: str, start: float) -> None:
    print(f"[{time.perf_counter() - start:6.1f}s] {message}")


if __name__ == "__main__":
    run(Paths())
