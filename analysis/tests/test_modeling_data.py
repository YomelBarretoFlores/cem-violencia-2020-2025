import numpy as np
import polars as pl
import pytest
from conftest import make_modeling_frame

from cem.modeling import data
from cem.modeling.config import ModelingConfig


def period_frame(periods: list[tuple[int, int]]) -> pl.DataFrame:
    return pl.DataFrame(
        {
            "year": [y for y, _ in periods],
            "month": [m for _, m in periods],
            "risk_level": ["Leve"] * len(periods),
        },
        schema_overrides={"year": pl.Int16, "month": pl.Int8},
    )


def test_window_starts_in_july_2021_and_ends_in_december_2025():
    df = period_frame([(2021, 6), (2021, 7), (2025, 12), (2026, 1), (2020, 12)])

    kept = data.select_window(df, ModelingConfig())

    assert list(zip(kept["year"], kept["month"], strict=True)) == [(2021, 7), (2025, 12)]


def test_split_puts_2025_in_test_and_earlier_window_months_in_development():
    df = period_frame([(2021, 6), (2021, 7), (2024, 12), (2025, 1), (2025, 12), (2026, 1)])

    dev, test = data.split_window(df, ModelingConfig())

    assert list(zip(dev["year"], dev["month"], strict=True)) == [(2021, 7), (2024, 12)]
    assert list(zip(test["year"], test["month"], strict=True)) == [(2025, 1), (2025, 12)]


def test_stratified_sample_has_exact_size_and_keeps_class_shares():
    df = make_modeling_frame(n=3000)

    sample = data.stratified_sample(df, 600, "risk_level", seed=42)

    assert sample.height == 600
    full = df["risk_level"].value_counts(normalize=True).sort("risk_level")
    part = sample["risk_level"].value_counts(normalize=True).sort("risk_level")
    assert np.allclose(full["proportion"], part["proportion"], atol=0.01)


def test_stratified_sample_is_deterministic_and_seed_dependent():
    df = make_modeling_frame(n=1000)

    first = data.stratified_sample(df, 300, "risk_level", seed=42)
    again = data.stratified_sample(df, 300, "risk_level", seed=42)
    other = data.stratified_sample(df, 300, "risk_level", seed=1)

    assert first.equals(again)
    assert not first.equals(other)


def test_stratified_sample_returns_everything_when_size_exceeds_rows():
    df = make_modeling_frame(n=200)

    assert data.stratified_sample(df, 10_000, "risk_level", seed=42).height == 200


def test_model_frame_contains_only_declared_features():
    X, y = data.model_frame(make_modeling_frame(n=100))

    assert list(X.columns) == data.FEATURES
    assert set(X.columns).isdisjoint(data.EXCLUDED)
    assert len(y) == 100


def test_every_excluded_column_has_a_reason_and_no_column_is_both_used_and_excluded():
    assert set(data.EXCLUDED) >= {
        "femicide_attempt",
        "violence_modality",
        "age_group",
        "aggressor_bond_detail",
        "intake_date",
        "year",
        "cases",
    }
    assert all(reason.strip() for reason in data.EXCLUDED.values())
    assert set(data.FEATURES).isdisjoint(data.EXCLUDED)
    assert data.TARGET not in data.FEATURES


def test_sentinel_counts_report_unknown_values_per_feature():
    df = make_modeling_frame(n=500).with_columns(
        pl.when(pl.int_range(pl.len()) < 3)
        .then(pl.lit("Sin información"))
        .otherwise(pl.col("paid_work"))
        .alias("paid_work")
    )

    counts = data.sentinel_counts(df)

    assert counts["paid_work"]["Sin información"] == 3
    assert counts["paid_work"]["No recogida en esta versión"] == 0
    assert set(counts) == set(data.FEATURES) - {"age", "month", "aggression_forms"}


def test_empty_form_lists_are_reported_as_a_real_category_not_missing():
    df = make_modeling_frame(n=500)

    summary = data.missing_data_summary(df)

    assert (
        summary["no_form_marked_rows"]
        == df.filter(pl.col("aggression_forms").list.len() == 0).height
    )
    assert summary["null_values"] == 0
    assert summary["imputation"].startswith("none")


@pytest.mark.parametrize("column", ["age", "month"])
def test_numeric_features_have_no_nulls_in_the_summary(column):
    summary = data.missing_data_summary(make_modeling_frame(n=300))

    assert summary["numeric_nulls"][column] == 0
