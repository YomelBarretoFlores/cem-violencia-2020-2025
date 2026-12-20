import json

import polars as pl

from cem.pipeline import Paths, run


def test_run_writes_raw_parquet_and_quality_report(excel_file, tmp_path):
    paths = Paths(source=excel_file, root=tmp_path)

    run(paths)

    raw = pl.read_parquet(paths.raw_parquet)
    assert raw.height == 2
    assert raw.schema["year"] == pl.Int16
    report = json.loads(paths.quality_report.read_text(encoding="utf-8"))
    assert report["rows"] == 2


def test_run_writes_clean_parquet_and_cleaning_log(excel_file, tmp_path):
    paths = Paths(source=excel_file, root=tmp_path)

    run(paths)

    cleaned = pl.read_parquet(paths.clean_parquet)
    assert cleaned.height == 2
    log = json.loads(paths.cleaning_report.read_text(encoding="utf-8"))
    assert log["rows_before"] == log["rows_after"] == 2
    assert "sex" in log["dropped_columns"]
