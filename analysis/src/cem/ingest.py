from pathlib import Path

import fastexcel
import polars as pl

from cem.schema import COLUMN_MAP, INTEGER_TYPES, SOURCE_COLUMNS


class SchemaError(ValueError):
    pass


def read_excel(path: Path) -> pl.DataFrame:
    sheet = fastexcel.read_excel(path).load_sheet(0, schema_sample_rows=None)
    return standardize(sheet.to_polars())


def standardize(df: pl.DataFrame) -> pl.DataFrame:
    """Rename to snake_case and enforce types without altering any value."""
    _check_columns(df)
    source_by_target = {v: k for k, v in COLUMN_MAP.items()}
    for target in INTEGER_TYPES:
        _check_integral(df, source_by_target[target])

    renamed = df.select(SOURCE_COLUMNS).rename(COLUMN_MAP)
    return renamed.with_columns(
        *(pl.col(c).cast(t, strict=True) for c, t in INTEGER_TYPES.items()),
        pl.col("intake_date").cast(pl.Date),
        pl.exclude(*INTEGER_TYPES, "intake_date").cast(pl.String),
    )


def _check_columns(df: pl.DataFrame) -> None:
    missing = [c for c in SOURCE_COLUMNS if c not in df.columns]
    if missing:
        raise SchemaError(f"Missing columns: {', '.join(missing)}")
    extra = [c for c in df.columns if c not in COLUMN_MAP]
    if extra:
        raise SchemaError(f"Unexpected columns: {', '.join(extra)}")


def _check_integral(df: pl.DataFrame, column: str) -> None:
    series = df[column]
    if series.dtype.is_float() and (series.drop_nulls() % 1 != 0).any():
        raise SchemaError(f"Non-integer values in {column}")
