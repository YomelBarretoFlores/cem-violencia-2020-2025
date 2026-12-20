import polars as pl
import pytest

from cem.ingest import SchemaError, read_excel, standardize
from cem.schema import COLUMN_MAP


def test_standardize_renames_and_types_columns(source_frame):
    out = standardize(source_frame)

    assert out.columns == list(COLUMN_MAP.values())
    assert out.schema["year"] == pl.Int16
    assert out.schema["month"] == pl.Int8
    assert out.schema["age"] == pl.Int16
    assert out.schema["cases"] == pl.Int32
    assert out.schema["intake_date"] == pl.Date
    assert out["age"].to_list() == [22, 45, 0]


def test_standardize_preserves_rows_and_values(source_frame):
    out = standardize(source_frame)

    assert out.height == source_frame.height
    assert out["risk_level"].to_list() == source_frame["Nivel de riesgo"].to_list()


def test_standardize_rejects_missing_column(source_frame):
    with pytest.raises(SchemaError, match="Missing columns: Edad"):
        standardize(source_frame.drop("Edad"))


def test_standardize_rejects_unexpected_column(source_frame):
    with pytest.raises(SchemaError, match="Unexpected columns: Extra"):
        standardize(source_frame.with_columns(pl.lit(1).alias("Extra")))


def test_standardize_rejects_fractional_integers(source_frame):
    broken = source_frame.with_columns(pl.Series("Edad", [22.0, 45.5, 0.0]))

    with pytest.raises(SchemaError, match="Non-integer values in Edad"):
        standardize(broken)


def test_read_excel_returns_standardized_frame(excel_file):
    out = read_excel(excel_file)

    assert out.height == 2
    assert out["age"].to_list() == [22, 61]
    assert out["sex"].unique().to_list() == ["Mujer"]
