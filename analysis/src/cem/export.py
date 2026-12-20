"""Aggregated, integer-encoded cubes for the static site. Only aggregates leave the pipeline."""

from typing import Any

import polars as pl

BASE_DIMENSIONS = ["year", "month", "department", "violence_type", "risk_level"]
# Public filters never select months, so breakdowns drop month; trends use the base cube.
BREAKDOWN_DIMENSIONS = [d for d in BASE_DIMENSIONS if d != "month"]
# One extra sociodemographic dimension per cube keeps cells from narrowing down to individuals.
BREAKDOWNS = [
    "age_group",
    "aggressor_bond",
    "attention_status",
    "prior_complaint",
    "education_level",
    "disability",
    "paid_work",
]


def cube(df: pl.DataFrame, dimensions: list[str]) -> dict[str, Any]:
    grouped = df.group_by(dimensions).agg(pl.col("cases").sum()).sort(dimensions)
    values = {d: sorted(grouped[d].unique().to_list()) for d in dimensions}
    codes = [
        pl.col(d).replace_strict(v, list(range(len(v))), return_dtype=pl.Int32)
        for d, v in values.items()
    ]
    rows = grouped.select(*codes, "cases").rows()
    return {"dimensions": dimensions, "values": values, "rows": [list(r) for r in rows]}


def forms_cube(df: pl.DataFrame) -> dict[str, Any]:
    exploded = df.explode("aggression_forms").drop_nulls("aggression_forms")
    exploded = exploded.rename({"aggression_forms": "aggression_form"})
    # A case can carry several forms, so these counts do not add up to total cases.
    dimensions = [*BREAKDOWN_DIMENSIONS, "aggression_form"]
    return {**cube(exploded, dimensions), "note": "cases_with_form"}


def build_artifacts(df: pl.DataFrame, women: pl.DataFrame) -> dict[str, dict[str, Any]]:
    artifacts = {"cube_base": cube(df, BASE_DIMENSIONS)}
    for dimension in BREAKDOWNS:
        artifacts[f"cube_{dimension}"] = cube(df, [*BREAKDOWN_DIMENSIONS, dimension])
    artifacts["cube_forms"] = forms_cube(df)
    artifacts["population"] = {"rows": women.sort("year", "department").to_dicts()}
    months = df.group_by("year").agg(pl.col("month").unique().sort()).sort("year")
    artifacts["manifest"] = {
        "total_cases": int(df["cases"].sum()),
        "months_by_year": {str(y): m for y, m in months.iter_rows()},
        "artifacts": sorted(artifacts),
    }
    return artifacts
