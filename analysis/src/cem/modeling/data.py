"""Model window, split, sampling and the exact set of columns that may reach a model."""

import numpy as np
import pandas as pd
import polars as pl
from sklearn.model_selection import train_test_split

from cem.modeling.config import ModelingConfig
from cem.schema import NO_FORM, NOT_COLLECTED, SENTINELS, UNKNOWN

TARGET = "risk_level"
FEATURES = [
    "violence_type",
    "aggression_forms",
    "age",
    "aggressor_bond",
    "attention_status",
    "prior_complaint",
    "prior_protection",
    "disability",
    "paid_work",
    "education_level",
    "department",
    "month",
]
# Nominal columns that get one-hot (LR, KNN) or integer codes (RF, HGB); month is cyclic.
NOMINAL = [
    "violence_type",
    "aggressor_bond",
    "attention_status",
    "prior_complaint",
    "prior_protection",
    "disability",
    "paid_work",
    "department",
    "month",
]
ORDINAL = "education_level"
NUMERIC = "age"
FORMS = "aggression_forms"

EXCLUDED: dict[str, str] = {
    "femicide_attempt": "Leakage: 88% of the 'Sí' records are Severo, so it restates the target.",
    "violence_modality": (
        "Contains the femicide attempt category and is only collected from 2023-10."
    ),
    "age_group": "Redundant: a coarse binning of age, which is already a feature.",
    "aggressor_bond_detail": (
        "Nested in aggressor_bond (Cramér's V reported in this file): adds no new partition."
    ),
    "intake_date": "A date identifier; its information is already in year and month.",
    "year": "Excluded to avoid learning period effects that cannot extrapolate to the test year.",
    "cases": "Constant 1 (one row is one case): no information.",
}


def _period() -> pl.Expr:
    return pl.col("year").cast(pl.Int32) * 100 + pl.col("month").cast(pl.Int32)


def select_window(df: pl.DataFrame, config: ModelingConfig) -> pl.DataFrame:
    return df.filter(_period().is_between(config.start_period, config.end_period))


def split_window(df: pl.DataFrame, config: ModelingConfig) -> tuple[pl.DataFrame, pl.DataFrame]:
    """Development = the window before the test year; test = the test year (out of time)."""
    window = select_window(df, config)
    return (
        window.filter(pl.col("year") < config.test_year),
        window.filter(pl.col("year") == config.test_year),
    )


def stratified_sample(df: pl.DataFrame, size: int, column: str, seed: int) -> pl.DataFrame:
    if size >= df.height:
        return df
    chosen, _ = train_test_split(
        np.arange(df.height), train_size=size, stratify=df[column].to_numpy(), random_state=seed
    )
    return df[np.sort(chosen)]


def model_frame(df: pl.DataFrame) -> tuple[pd.DataFrame, np.ndarray]:
    return df.select(FEATURES).to_pandas(), df[TARGET].to_numpy()


def class_shares(df: pl.DataFrame, order: list[str]) -> dict[str, dict[str, float]]:
    counts = dict(df[TARGET].value_counts().iter_rows())
    return {c: {"rows": counts.get(c, 0), "share": counts.get(c, 0) / df.height} for c in order}


def sentinel_counts(df: pl.DataFrame) -> dict[str, dict[str, int]]:
    columns = [c for c in FEATURES if df.schema[c] == pl.String]
    return {c: {s: int((df[c] == s).sum()) for s in SENTINELS} for c in columns}


def missing_data_summary(df: pl.DataFrame) -> dict:
    """Evidence that no imputation is needed: unknowns are rare and kept as categories."""
    sentinels = sentinel_counts(df)
    string_columns = list(sentinels)
    any_sentinel = df.select(
        pl.any_horizontal(*[pl.col(c).is_in(list(SENTINELS)) for c in string_columns])
    ).to_series()
    numeric = [c for c in FEATURES if c not in string_columns and c != FORMS]
    no_form = df[FORMS].list.len() == 0
    return {
        "imputation": "none: unknown values are rare and kept as their own category",
        "rows": df.height,
        "null_values": int(sum(df[c].null_count() for c in FEATURES)),
        "numeric_nulls": {c: df[c].null_count() for c in numeric},
        "sentinel_counts": sentinels,
        "rows_with_any_sentinel": int(any_sentinel.sum()),
        "share_rows_with_any_sentinel": float(any_sentinel.mean()),
        "no_form_marked_rows": int(no_form.sum()),
        "no_form_marker": NO_FORM,
        "sentinel_labels": {"unknown": UNKNOWN, "not_collected": NOT_COLLECTED},
    }
