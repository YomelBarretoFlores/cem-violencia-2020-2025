"""Inferential statistics with explicit assumption checks and effect sizes.

With n close to 800k almost any difference is significant, so every result carries an
effect size and its interpretation; conclusions should rest on the effect, not the p-value.
"""

import itertools
import math
from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
import polars as pl
import scikit_posthocs as sp
import statsmodels.api as sm
import statsmodels.formula.api as smf
from scipy import stats as sps
from scipy.optimize import minimize_scalar
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.oneway import anova_oneway

from cem.schema import EDUCATION_ORDER, RISK_ORDER, SENTINELS

ALPHA = 0.05
OTHER = "Otras categorías"
# Cohen (1988) thresholds for Cramér's V by df* = min(r - 1, c - 1): small, medium, large.
CRAMERS_V_THRESHOLDS = {1: (0.10, 0.30, 0.50), 2: (0.07, 0.21, 0.35), 3: (0.06, 0.17, 0.29)}
CRAMERS_V_THRESHOLDS_4PLUS = (0.05, 0.15, 0.25)
# Tomczak & Tomczak (2014) for epsilon squared; Cohen (1988) for correlation-like r.
EPSILON_SQUARED_THRESHOLDS = (0.01, 0.08, 0.26)
CORRELATION_THRESHOLDS = (0.10, 0.30, 0.50)
# Kim (2013): with n > 300, |skew| > 2 or |excess kurtosis| > 7 means substantial non-normality.
MAX_SKEW, MAX_KURTOSIS = 2.0, 7.0
# Practical homogeneity rule: ANOVA tolerates a largest/smallest variance ratio below 2.
MAX_VARIANCE_RATIO = 2.0
MAX_DISPERSION = 1.5
QQ_PROBABILITIES = np.linspace(0.01, 0.99, 33)
RISK_PREDICTORS = [
    "violence_type",
    "aggressor_bond",
    "attention_status",
    "prior_complaint",
    "prior_protection",
    "disability",
    "paid_work",
    "education_level",
    "age_group",
    "department",
]


@dataclass(frozen=True)
class Contingency:
    table: np.ndarray
    rows: list[str]
    cols: list[str]


def contingency_table(df: pl.DataFrame, row: str, col: str, weight: str = "cases") -> Contingency:
    grouped = df.group_by(row, col).agg(pl.col(weight).sum())
    rows = sorted(grouped[row].unique().to_list())
    cols = sorted(grouped[col].unique().to_list())
    table = np.zeros((len(rows), len(cols)), dtype=np.int64)
    row_index = {v: i for i, v in enumerate(rows)}
    col_index = {v: j for j, v in enumerate(cols)}
    for r, c, n in grouped.iter_rows():
        table[row_index[r], col_index[c]] = n
    return Contingency(table, rows, cols)


def expected_frequencies(table: np.ndarray) -> np.ndarray:
    return np.outer(table.sum(axis=1), table.sum(axis=0)) / table.sum()


def expected_check(expected: np.ndarray) -> dict[str, Any]:
    """Cochran's rule: no expected count below 1 and at most 20% below 5."""
    share_below_5 = float((expected < 5).mean())
    min_expected = float(expected.min())
    return {
        "min_expected": min_expected,
        "share_below_5": share_below_5,
        "passes": min_expected >= 1 and share_below_5 <= 0.2,
    }


def adjusted_residuals(table: np.ndarray) -> np.ndarray:
    n = table.sum()
    row_share = table.sum(axis=1, keepdims=True) / n
    col_share = table.sum(axis=0, keepdims=True) / n
    expected = expected_frequencies(table)
    return (table - expected) / np.sqrt(expected * (1 - row_share) * (1 - col_share))


def cramers_v(chi2: float, n: int, shape: tuple[int, int]) -> float:
    """Bias-corrected Cramér's V (Bergsma, 2013)."""
    r, k = shape
    phi2 = max(0.0, chi2 / n - (k - 1) * (r - 1) / (n - 1))
    r_corr = r - (r - 1) ** 2 / (n - 1)
    k_corr = k - (k - 1) ** 2 / (n - 1)
    denominator = min(k_corr - 1, r_corr - 1)
    return math.sqrt(phi2 / denominator) if denominator > 0 else 0.0


def interpret_cramers_v(v: float, df_star: int) -> str:
    thresholds = CRAMERS_V_THRESHOLDS.get(df_star, CRAMERS_V_THRESHOLDS_4PLUS)
    return _label(v, thresholds)


def chi_square(df: pl.DataFrame, row: str, col: str, alpha: float = ALPHA) -> dict[str, Any]:
    ct = contingency_table(df, row, col)
    merged, dropped = [], 0
    if not expected_check(expected_frequencies(ct.table))["passes"]:
        ct, merged, dropped = _pool_rare_rows(ct)

    result = sps.chi2_contingency(ct.table, correction=False)
    n = int(ct.table.sum())
    df_star = min(ct.table.shape) - 1
    v = cramers_v(result.statistic, n, ct.table.shape)
    residuals = adjusted_residuals(ct.table)
    # Bonferroni over all cells keeps the familywise error of the post-hoc reading at alpha.
    critical_z = float(sps.norm.ppf(1 - alpha / (2 * ct.table.size)))
    cells = [
        {
            "row": r,
            "col": c,
            "observed": int(ct.table[i, j]),
            "expected": float(result.expected_freq[i, j]),
            "residual": float(residuals[i, j]),
            "significant": bool(abs(residuals[i, j]) > critical_z),
        }
        for (i, r), (j, c) in itertools.product(enumerate(ct.rows), enumerate(ct.cols))
    ]
    return {
        "row": row,
        "col": col,
        "n": n,
        "statistic": float(result.statistic),
        "dof": int(result.dof),
        "p_value": float(result.pvalue),
        "cramers_v": v,
        "df_star": df_star,
        "effect": interpret_cramers_v(v, df_star),
        "assumptions": {"expected_frequencies": expected_check(result.expected_freq)},
        "merged_categories": merged,
        "dropped_rows": dropped,
        "residuals": {"critical_z": critical_z, "cells": cells},
    }


def holm(p_values: list[float]) -> list[float]:
    return multipletests(p_values, method="holm")[1].tolist()


def compare_groups(df: pl.DataFrame, value: str, group: str, order: list[str]) -> dict[str, Any]:
    expanded = df.select(pl.col(value, group).repeat_by("cases").explode())
    samples = {g: expanded.filter(pl.col(group) == g)[value].to_numpy() for g in order}
    samples = {g: s for g, s in samples.items() if s.size}
    arrays = list(samples.values())
    n = sum(s.size for s in arrays)

    normality = {g: _normality(s) for g, s in samples.items()}
    variances = [float(np.var(s, ddof=1)) for s in arrays]
    levene = sps.levene(*arrays, center="median")
    variance_ratio = max(variances) / min(variances)
    homogeneity = {
        "brown_forsythe_statistic": float(levene.statistic),
        "brown_forsythe_p_value": float(levene.pvalue),
        "variance_ratio": variance_ratio,
        "passes": variance_ratio < MAX_VARIANCE_RATIO,
    }

    normal = not any(v["substantial_non_normality"] for v in normality.values())
    if normal and homogeneity["passes"]:
        chosen, primary = "anova", _anova(arrays)
    elif normal:
        chosen, primary = "welch_anova", _welch(arrays)
    else:
        chosen, primary = "kruskal_wallis", None

    kruskal = sps.kruskal(*arrays)
    epsilon_squared = float(kruskal.statistic / (n - 1))
    kruskal_result = {
        "statistic": float(kruskal.statistic),
        "p_value": float(kruskal.pvalue),
        "epsilon_squared": epsilon_squared,
        "effect": _label(epsilon_squared, EPSILON_SQUARED_THRESHOLDS),
    }
    primary = primary or kruskal_result
    return {
        "value": value,
        "group": group,
        "n": n,
        "groups": [_describe(g, s) for g, s in samples.items()],
        "assumptions": {"normality": normality, "homogeneity": homogeneity},
        "chosen_test": chosen,
        "p_value": primary["p_value"],
        "primary": primary,
        "kruskal": kruskal_result,
        "posthoc": _dunn(samples),
    }


def kendall(
    df: pl.DataFrame,
    x: str,
    y: str,
    x_order: list[str] | None,
    y_order: list[str],
) -> dict[str, Any]:
    """Kendall's tau-b weighted by cases; `x_order=None` treats x as numeric."""
    valid = pl.col(y).is_in(y_order)
    if x_order is not None:
        valid = valid & pl.col(x).is_in(x_order)
    kept = df.filter(valid).select(pl.col(x, y).repeat_by("cases").explode())
    x_values = _ranks(kept[x], x_order) if x_order is not None else kept[x].to_numpy()
    y_values = _ranks(kept[y], y_order)
    result = sps.kendalltau(x_values, y_values, variant="b")
    tau = float(result.statistic)
    # Greiner's relation maps tau to a Pearson-like r so Cohen's thresholds apply.
    r_equivalent = math.sin(math.pi * tau / 2)
    return {
        "x": x,
        "y": y,
        "n": kept.height,
        "excluded_cases": int(df["cases"].sum()) - kept.height,
        "tau_b": tau,
        "p_value": float(result.pvalue),
        "r_equivalent": r_equivalent,
        "effect": _label(abs(r_equivalent), CORRELATION_THRESHOLDS),
    }


def common_months(df: pl.DataFrame) -> list[int]:
    per_year = df.group_by("year").agg(pl.col("month").unique())["month"].to_list()
    return sorted(set.intersection(*(set(m) for m in per_year)))


def complete_years(df: pl.DataFrame) -> list[int]:
    per_year = df.group_by("year").agg(pl.col("month").n_unique().alias("months"))
    return sorted(per_year.filter(pl.col("months") == 12)["year"].to_list())


def yearly_counts(df: pl.DataFrame, months: list[int]) -> dict[str, Any]:
    """Negative binomial or Poisson GLM of monthly counts on year and month fixed effects.

    The model assumes one seasonal pattern shared by all years; `residuals_by_year`
    exposes years that break it (e.g. a lockdown), which would invalidate their ratios.
    """
    monthly = (
        df.filter(pl.col("month").is_in(months))
        .group_by("year", "month")
        .agg(pl.col("cases").sum().alias("count"))
        .sort("year", "month")
        .to_pandas()
    )
    reference = int(monthly["year"].min())
    formula = f"count ~ C(year, Treatment({reference})) + C(month)"

    poisson = smf.glm(formula, data=monthly, family=sm.families.Poisson()).fit()
    dispersion = float(poisson.pearson_chi2 / poisson.df_resid)
    residuals = monthly.assign(residual=poisson.resid_pearson.abs())
    residuals_by_year = [
        {"year": int(y), "mean_abs_pearson": float(v)}
        for y, v in residuals.groupby("year")["residual"].mean().items()
    ]
    overdispersed = dispersion > MAX_DISPERSION
    if overdispersed:
        fitted, alpha, alpha_converged = _fit_negative_binomial(formula, monthly)
        model, extra = "negative_binomial", {"alpha": alpha}
        converged = alpha_converged and bool(fitted.converged)
    else:
        fitted, model, extra = poisson, "poisson", {}
        converged = bool(poisson.converged)

    conf = fitted.conf_int()
    rate_ratios = []
    for name in fitted.params.index:
        if not name.startswith("C(year"):
            continue
        year = int(name.split("[T.")[1].rstrip("]"))
        rate_ratios.append(
            {
                "year": year,
                "irr": float(np.exp(fitted.params[name])),
                "ci_low": float(np.exp(conf.loc[name, 0])),
                "ci_high": float(np.exp(conf.loc[name, 1])),
                "p_value": float(fitted.pvalues[name]),
            }
        )
    totals = monthly.groupby("year")["count"].sum()
    return {
        "years": sorted(int(y) for y in monthly["year"].unique()),
        "months": months,
        "reference_year": reference,
        "model": model,
        "converged": converged,
        "observations": len(monthly),
        "assumptions": {
            "dispersion": {
                "value": dispersion,
                "threshold": MAX_DISPERSION,
                "passes": not overdispersed,
            },
            "residuals_by_year": residuals_by_year,
        },
        "totals": [{"year": int(y), "cases": int(c)} for y, c in totals.items()],
        "rate_ratios": rate_ratios,
        **extra,
    }


def build_report(df: pl.DataFrame) -> dict[str, Any]:
    """Risk-level associations, age, ordinal trends and yearly change, with Holm over the family."""
    chi = [_chi_square_excluding_sentinels(df, v) for v in RISK_PREDICTORS]
    age = compare_groups(df, "age", "risk_level", RISK_ORDER)
    ordinal = [
        kendall(df, "education_level", "risk_level", EDUCATION_ORDER, RISK_ORDER),
        kendall(df, "age", "risk_level", None, RISK_ORDER),
    ]
    months = common_months(df)
    in_common = df.filter(pl.col("month").is_in(months))
    in_common = in_common.with_columns(pl.col("year").cast(pl.String))
    risk_by_year = chi_square(in_common, "year", "risk_level")
    _attach_holm([*chi, age, *ordinal, risk_by_year])

    new_cases = df.filter(pl.col("attention_status") == "Nuevo")
    sensitivity = [
        _chi_square_excluding_sentinels(new_cases, v)
        for v in RISK_PREDICTORS
        if v != "attention_status"
    ]
    _attach_holm(sensitivity)

    complete = df.filter(pl.col("year").is_in(complete_years(df)))

    return {
        "alpha": ALPHA,
        "n": int(df["cases"].sum()),
        "chi_square": chi,
        "chi_square_new_cases": sensitivity,
        "age_by_risk": age,
        "ordinal": ordinal,
        "risk_by_year": risk_by_year,
        "yearly_counts": yearly_counts(complete, common_months(complete)),
        "yearly_counts_all_years": yearly_counts(df, months),
    }


def _chi_square_excluding_sentinels(df: pl.DataFrame, variable: str) -> dict[str, Any]:
    kept = df.filter(~pl.col(variable).is_in(SENTINELS))
    result = chi_square(kept, variable, "risk_level")
    return {**result, "excluded_cases": int(df["cases"].sum()) - result["n"]}


def _attach_holm(results: list[dict[str, Any]]) -> None:
    for result, adjusted in zip(results, holm([r["p_value"] for r in results]), strict=True):
        result["p_adjusted"] = adjusted


def _fit_negative_binomial(formula: str, data: pd.DataFrame) -> tuple[Any, float, bool]:
    """NB2 GLM with alpha chosen by profile likelihood.

    statsmodels' joint MLE fails to converge (or returns NaN) when alpha is tiny, as with
    ~11k cases per month; a bounded 1-D search over log(alpha) is stable and deterministic.
    """

    def fit(log_alpha: float) -> Any:
        family = sm.families.NegativeBinomial(alpha=math.exp(log_alpha))
        return smf.glm(formula, data=data, family=family).fit()

    search = minimize_scalar(
        lambda a: -fit(a).llf, bounds=(math.log(1e-6), math.log(10.0)), method="bounded"
    )
    return fit(search.x), math.exp(search.x), bool(search.success)


def _pool_rare_rows(ct: Contingency) -> tuple[Contingency, list[str], int]:
    expected = expected_frequencies(ct.table)
    rare = expected.min(axis=1) < 5
    merged = [r for r, is_rare in zip(ct.rows, rare, strict=True) if is_rare]
    kept_rows = [r for r, is_rare in zip(ct.rows, rare, strict=True) if not is_rare]
    pooled = ct.table[rare].sum(axis=0, keepdims=True)
    table = np.vstack([ct.table[~rare], pooled])
    candidate = Contingency(table, [*kept_rows, OTHER], ct.cols)
    if expected_check(expected_frequencies(candidate.table))["passes"]:
        return candidate, merged, 0
    # The pool is still too sparse to test reliably; exclude it and report how many rows.
    return Contingency(ct.table[~rare], kept_rows, ct.cols), merged, int(pooled.sum())


def _normality(sample: np.ndarray) -> dict[str, Any]:
    skew = float(sps.skew(sample))
    kurtosis = float(sps.kurtosis(sample))
    sd = sample.std(ddof=1)
    standardized = np.quantile((sample - sample.mean()) / sd, QQ_PROBABILITIES) if sd else []
    return {
        "skewness": skew,
        "excess_kurtosis": kurtosis,
        "substantial_non_normality": abs(skew) > MAX_SKEW or abs(kurtosis) > MAX_KURTOSIS,
        "qq": [
            {"theoretical": float(t), "sample": float(s)}
            for t, s in zip(sps.norm.ppf(QQ_PROBABILITIES), standardized, strict=False)
        ],
    }


def _describe(group: str, sample: np.ndarray) -> dict[str, Any]:
    q1, median, q3 = np.quantile(sample, [0.25, 0.5, 0.75])
    return {
        "group": group,
        "n": int(sample.size),
        "mean": float(sample.mean()),
        "sd": float(sample.std(ddof=1)),
        "median": float(median),
        "q1": float(q1),
        "q3": float(q3),
    }


def _anova(arrays: list[np.ndarray]) -> dict[str, Any]:
    result = sps.f_oneway(*arrays)
    return {
        "statistic": float(result.statistic),
        "p_value": float(result.pvalue),
        "eta_squared": _eta_squared(arrays),
    }


def _welch(arrays: list[np.ndarray]) -> dict[str, Any]:
    result = anova_oneway(arrays, use_var="unequal")
    return {
        "statistic": float(result.statistic),
        "p_value": float(result.pvalue),
        "eta_squared": _eta_squared(arrays),
    }


def _eta_squared(arrays: list[np.ndarray]) -> float:
    pooled = np.concatenate(arrays)
    grand = pooled.mean()
    between = sum(a.size * (a.mean() - grand) ** 2 for a in arrays)
    return float(between / ((pooled - grand) ** 2).sum())


def _dunn(samples: dict[str, np.ndarray]) -> list[dict[str, Any]]:
    frame = pd.DataFrame(
        {
            "value": np.concatenate(list(samples.values())),
            "group": np.repeat(list(samples), [s.size for s in samples.values()]),
        }
    )
    matrix = sp.posthoc_dunn(frame, val_col="value", group_col="group", p_adjust="holm")
    return [
        {"pair": [a, b], "p_adjusted": float(matrix.loc[a, b])}
        for a, b in itertools.combinations(samples, 2)
    ]


def _ranks(series: pl.Series, order: list[str]) -> np.ndarray:
    rank = {v: i for i, v in enumerate(order)}
    return np.array([rank[v] for v in series.to_list()])


def _label(value: float, thresholds: tuple[float, float, float]) -> str:
    small, medium, large = thresholds
    if value >= large:
        return "large"
    if value >= medium:
        return "medium"
    if value >= small:
        return "small"
    return "negligible"
