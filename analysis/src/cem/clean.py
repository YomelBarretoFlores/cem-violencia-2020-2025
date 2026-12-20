"""Cleaning rules. Each one is backed by evidence in reports/quality.json; none imputes values."""

import polars as pl

from cem.schema import NO_FORM, NOT_APPLICABLE, NOT_COLLECTED, UNKNOWN

# Constant across all rows (sex is always "Mujer") or redundant (month_name mirrors month).
DROPPED_COLUMNS = ["geo_reference", "record_class", "sex", "additional_modality", "month_name"]
CASE_VARIANT_COLUMNS = ["aggressor_bond", "education_level"]
UNCOLLECTED_CANDIDATES = ["disability"]


def clean(df: pl.DataFrame) -> pl.DataFrame:
    out = unify_case(df, CASE_VARIANT_COLUMNS)
    out = recode_not_applicable(out)
    for column in UNCOLLECTED_CANDIDATES:
        out = mark_uncollected(out, column)
    return split_forms(out).drop(DROPPED_COLUMNS)


def unify_case(df: pl.DataFrame, columns: list[str]) -> pl.DataFrame:
    """Older records use Title Case; map each value to its most frequent spelling."""
    for column in columns:
        canonical = (
            df.group_by(column)
            .len()
            .sort("len", column, descending=[True, False])
            .group_by(pl.col(column).str.to_lowercase().alias("_key"), maintain_order=True)
            .agg(pl.col(column).first().alias("_canonical"))
        )
        df = (
            df.with_columns(pl.col(column).str.to_lowercase().alias("_key"))
            .join(canonical, on="_key", how="left", maintain_order="left")
            .with_columns(pl.col("_canonical").alias(column))
            .drop("_key", "_canonical")
        )
    return df


def recode_not_applicable(df: pl.DataFrame) -> pl.DataFrame:
    """Protection measures are only asked when a prior complaint exists."""
    skipped = (pl.col("prior_complaint") == "No") & (pl.col("prior_protection") == UNKNOWN)
    return df.with_columns(
        pl.when(skipped)
        .then(pl.lit(NOT_APPLICABLE))
        .otherwise(pl.col("prior_protection"))
        .alias("prior_protection")
    )


def mark_uncollected(df: pl.DataFrame, column: str) -> pl.DataFrame:
    """A month where every record is unknown means the field did not exist in that form version."""
    all_unknown = (pl.col(column) == UNKNOWN).all().over("year", "month")
    return df.with_columns(
        pl.when(all_unknown).then(pl.lit(NOT_COLLECTED)).otherwise(pl.col(column)).alias(column)
    )


def split_forms(df: pl.DataFrame) -> pl.DataFrame:
    # set_difference does not keep order; sorting keeps the output deterministic.
    forms = pl.col("aggression_forms").str.split("; ").list.set_difference(pl.lit([NO_FORM]))
    return df.with_columns(forms.list.sort())


def changes(before: pl.DataFrame, after: pl.DataFrame) -> dict[str, int]:
    """Rows whose value changed, per column kept with the same type."""
    shared = [c for c in after.columns if c in before.columns and before[c].dtype == after[c].dtype]
    counts = {c: int((before[c] != after[c]).sum()) for c in shared}
    return {c: n for c, n in counts.items() if n}
