"""INEI female population and rates per 100,000 women."""

from collections.abc import Iterable
from pathlib import Path

import polars as pl
from openpyxl import load_workbook
from scipy.stats import chi2

NATIONAL_UBIGEO = "000000"
PER = 100_000
NAME_FIXES = {"Prov. Const. del Callao": "Callao"}


def read_inei(path: Path, years: Iterable[int]) -> pl.DataFrame:
    wanted = set(years)
    records = []
    national: dict[int, int] = {}
    for sheet in load_workbook(path, read_only=True, data_only=True):
        rows = list(sheet.iter_rows(values_only=True))
        header = next(r for r in rows if r and r[0] == "Ubigeo")
        # Each year spans three columns (Total, Hombre, Mujer); women sit two to the right.
        women_columns = {
            y: i + 2 for i, y in enumerate(header) if isinstance(y, int) and y in wanted
        }
        for row in rows:
            ubigeo = str(row[0]).strip() if row and row[0] is not None else ""
            if not (ubigeo.isdigit() and len(ubigeo) == 6):
                continue
            for year, column in women_columns.items():
                if ubigeo == NATIONAL_UBIGEO:
                    national[year] = int(row[column])
                else:
                    name = str(row[1]).strip()
                    records.append((NAME_FIXES.get(name, name), year, int(row[column])))

    df = pl.DataFrame(records, schema=["department", "year", "women"], orient="row")
    _check_national_totals(df, national)
    return df.sort("year", "department")


def poisson_interval(count: int, alpha: float = 0.05) -> tuple[float, float]:
    """Exact (Garwood) confidence interval for a Poisson count."""
    low = 0.0 if count == 0 else chi2.ppf(alpha / 2, 2 * count) / 2
    high = chi2.ppf(1 - alpha / 2, 2 * count + 2) / 2
    return float(low), float(high)


def department_rates(cases: pl.DataFrame, women: pl.DataFrame) -> pl.DataFrame:
    counts = cases.group_by("department", "year").agg(pl.col("cases").sum())
    joined = counts.join(women, on=["department", "year"], how="left")
    missing = joined.filter(pl.col("women").is_null())["department"].unique().sort().to_list()
    if missing:
        raise ValueError(f"No population for: {', '.join(missing)}")

    national = (
        counts.group_by("year")
        .agg(pl.col("cases").sum())
        .join(women.group_by("year").agg(pl.col("women").sum()), on="year")
        .select("year", (pl.col("cases") / pl.col("women") * PER).alias("national_rate"))
    )
    intervals = [poisson_interval(c) for c in joined["cases"].to_list()]
    return (
        joined.with_columns(
            (pl.col("cases") / pl.col("women") * PER).alias("rate"),
            pl.Series("ci_low", [lo for lo, _ in intervals]) / pl.col("women") * PER,
            pl.Series("ci_high", [hi for _, hi in intervals]) / pl.col("women") * PER,
        )
        .join(national, on="year")
        .with_columns((pl.col("rate") / pl.col("national_rate")).alias("ratio_to_national"))
        .sort("year", "department")
    )


def _check_national_totals(df: pl.DataFrame, national: dict[int, int]) -> None:
    sums = dict(df.group_by("year").agg(pl.col("women").sum()).iter_rows())
    wrong = [y for y, total in national.items() if sums.get(y) != total]
    if wrong:
        raise ValueError(f"Departments do not add up to the national total in: {wrong}")
