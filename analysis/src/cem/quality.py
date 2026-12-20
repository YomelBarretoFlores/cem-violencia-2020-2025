"""Data quality profiling of the standardized source. Reports only; never mutates data."""

from typing import Any

import polars as pl

from cem.schema import SENTINELS

AGE_GROUP_BOUNDS: dict[str, tuple[int, int | None]] = {
    "0 a 17 años": (0, 17),
    "18 a 59 años": (18, 59),
    "60 años a más": (60, None),
}
MAX_CATEGORIES = 50


def null_counts(df: pl.DataFrame) -> dict[str, int]:
    return {c: n for c in df.columns if (n := df[c].null_count())}


def sentinel_counts_by_year(df: pl.DataFrame) -> list[dict[str, Any]]:
    rows = []
    for column in _string_columns(df):
        for sentinel in SENTINELS:
            counts = df.filter(pl.col(column) == sentinel).group_by("year").len().sort("year")
            rows += [
                {"column": column, "sentinel": sentinel, "year": y, "count": n}
                for y, n in counts.iter_rows()
            ]
    return rows


def constant_columns(df: pl.DataFrame) -> list[str]:
    return [c for c in df.columns if df[c].n_unique() == 1]


def duplicate_summary(df: pl.DataFrame) -> dict[str, int]:
    duplicated = df.filter(df.is_duplicated())
    return {"rows": duplicated.height, "groups": duplicated.unique().height}


def case_variants(df: pl.DataFrame) -> dict[str, list[list[str]]]:
    result = {}
    for column in _string_columns(df):
        groups = (
            df.select(pl.col(column).drop_nulls().unique())
            .group_by(pl.col(column).str.to_lowercase().alias("key"))
            .agg(pl.col(column).sort())
            .filter(pl.col(column).list.len() > 1)
            .sort("key")
        )
        if groups.height:
            result[column] = groups[column].to_list()
    return result


def consistency_checks(df: pl.DataFrame) -> dict[str, int]:
    out_of_group = pl.lit(False)
    for group, (low, high) in AGE_GROUP_BOUNDS.items():
        outside = pl.col("age") < low
        if high is not None:
            outside = outside | (pl.col("age") > high)
        out_of_group = out_of_group | ((pl.col("age_group") == group) & outside)

    checks = df.select(
        (pl.col("intake_date").dt.year() != pl.col("year")).sum().alias("date_year_mismatch"),
        (pl.col("intake_date").dt.month() != pl.col("month")).sum().alias("date_month_mismatch"),
        out_of_group.sum().alias("age_group_mismatch"),
        (pl.col("age") == 0).sum().alias("age_zero"),
        (pl.col("age") >= 100).sum().alias("age_100_plus"),
    )
    return {k: int(v) for k, v in checks.row(0, named=True).items()}


def crosstab(df: pl.DataFrame, a: str, b: str) -> list[dict[str, Any]]:
    return df.group_by(a, b).len("count").sort(a, b).to_dicts()


def months_by_year(df: pl.DataFrame) -> dict[str, list[int]]:
    grouped = df.group_by("year").agg(pl.col("month").unique().sort()).sort("year")
    return {str(y): m for y, m in grouped.iter_rows()}


def categories(df: pl.DataFrame) -> dict[str, list[dict[str, Any]]]:
    result = {}
    for column in _string_columns(df):
        if df[column].n_unique() <= MAX_CATEGORIES:
            counts = df[column].value_counts(sort=True, name="count")
            result[column] = counts.rename({column: "value"}).to_dicts()
    return result


def build_report(df: pl.DataFrame) -> dict[str, Any]:
    return {
        "rows": df.height,
        "columns": df.columns,
        "date_range": [str(df["intake_date"].min()), str(df["intake_date"].max())],
        "months_by_year": months_by_year(df),
        "null_counts": null_counts(df),
        "sentinels_by_year": sentinel_counts_by_year(df),
        "constant_columns": constant_columns(df),
        "duplicates": duplicate_summary(df),
        "case_variants": case_variants(df),
        "consistency": consistency_checks(df),
        "crosstabs": {
            "prior_complaint_x_prior_protection": crosstab(
                df, "prior_complaint", "prior_protection"
            ),
            "femicide_attempt_x_risk_level": crosstab(df, "femicide_attempt", "risk_level"),
        },
        "categories": categories(df),
    }


def _string_columns(df: pl.DataFrame) -> list[str]:
    return [c for c, t in df.schema.items() if t == pl.String]
