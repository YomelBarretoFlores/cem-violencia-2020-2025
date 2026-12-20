import json

import polars as pl
import pytest

from cem.pipeline import Paths, run


def test_ingest_stage_writes_raw_parquet_and_quality_report(excel_file, tmp_path):
    paths = Paths(source=excel_file, root=tmp_path)

    run(paths, stages=["ingest"])

    raw = pl.read_parquet(paths.raw_parquet)
    assert raw.height == 2
    assert raw.schema["year"] == pl.Int16
    report = json.loads(paths.quality_report.read_text(encoding="utf-8"))
    assert report["rows"] == 2


def test_ingest_stage_writes_clean_parquet_and_cleaning_log(excel_file, tmp_path):
    paths = Paths(source=excel_file, root=tmp_path)

    run(paths, stages=["ingest"])

    cleaned = pl.read_parquet(paths.clean_parquet)
    assert cleaned.height == 2
    log = json.loads(paths.cleaning_report.read_text(encoding="utf-8"))
    assert log["rows_before"] == log["rows_after"] == 2
    assert "sex" in log["dropped_columns"]


def test_stats_stage_reads_clean_parquet_and_writes_report(clean_like_frame, tmp_path):
    paths = Paths(root=tmp_path)
    paths.clean_parquet.parent.mkdir(parents=True)
    clean_like_frame.write_parquet(paths.clean_parquet)

    run(paths, stages=["stats"])

    report = json.loads(paths.stats_report.read_text(encoding="utf-8"))
    assert report["n"] == clean_like_frame.height


def test_run_rejects_unknown_stage(tmp_path):
    with pytest.raises(ValueError, match="Unknown stage: nope"):
        run(Paths(root=tmp_path), stages=["nope"])
