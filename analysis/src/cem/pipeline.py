import json
import time
from dataclasses import dataclass
from pathlib import Path

from cem import quality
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
    def quality_report(self) -> Path:
        return self.root / "reports" / "quality.json"


def run(paths: Paths) -> None:
    start = time.perf_counter()
    df = read_excel(paths.source)
    _log(f"ingest: {df.height:,} rows x {df.width} cols", start)

    paths.raw_parquet.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(paths.raw_parquet, compression="zstd")
    _log(f"raw parquet: {paths.raw_parquet.stat().st_size / 1e6:.1f} MB", start)

    _write_json(paths.quality_report, quality.build_report(df))
    _log(f"quality report: {paths.quality_report}", start)


def _write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def _log(message: str, start: float) -> None:
    print(f"[{time.perf_counter() - start:6.1f}s] {message}")


if __name__ == "__main__":
    run(Paths())
