import numpy as np
import polars as pl
import pytest
from scipy.stats import chi2_contingency

from cem import stats


def table_frame(table: list[list[int]], rows=("a", "b", "c"), cols=("x", "y", "z")) -> pl.DataFrame:
    records = [
        {"row": rows[i], "col": cols[j], "cases": n}
        for i, line in enumerate(table)
        for j, n in enumerate(line)
        if n
    ]
    return pl.DataFrame(records)


def test_contingency_table_sums_cases_not_rows():
    df = pl.DataFrame({"row": ["a", "a", "b"], "col": ["x", "x", "y"], "cases": [2, 3, 1]})

    ct = stats.contingency_table(df, "row", "col")

    assert ct.rows == ["a", "b"]
    assert ct.cols == ["x", "y"]
    assert ct.table.tolist() == [[5, 0], [0, 1]]


def test_adjusted_residuals_squared_equal_chi_square_in_2x2():
    table = np.array([[10, 20], [30, 40]])
    chi2 = chi2_contingency(table, correction=False).statistic

    residuals = stats.adjusted_residuals(table)

    assert np.allclose(residuals**2, chi2)


def test_chi_square_matches_scipy_statistic():
    table = [[120, 80, 40], [60, 90, 70], [30, 50, 90]]
    expected = chi2_contingency(np.array(table), correction=False)

    result = stats.chi_square(table_frame(table), "row", "col")

    assert result["statistic"] == pytest.approx(expected.statistic)
    assert result["dof"] == expected.dof
    assert result["n"] == sum(map(sum, table))
    assert result["assumptions"]["expected_frequencies"]["passes"] is True


def test_cramers_v_is_one_for_perfect_association():
    result = stats.chi_square(table_frame([[5000, 0, 0], [0, 5000, 0], [0, 0, 5000]]), "row", "col")

    assert result["cramers_v"] == pytest.approx(1.0, abs=1e-3)
    assert result["effect"] == "large"


def test_cramers_v_is_zero_without_association():
    proportional = [[100, 200, 300], [200, 400, 600], [50, 100, 150]]

    result = stats.chi_square(table_frame(proportional), "row", "col")

    assert result["cramers_v"] == pytest.approx(0.0, abs=1e-9)
    assert result["effect"] == "negligible"


def test_chi_square_merges_rare_categories_when_expected_counts_are_low():
    table = [[500, 500, 500], [400, 600, 500], [1, 1, 0]]

    result = stats.chi_square(table_frame(table), "row", "col")

    assert result["merged_categories"] == ["c"]
    assert result["assumptions"]["expected_frequencies"]["passes"] is True
    assert result["dof"] == 2


def test_holm_adjustment_known_values():
    assert stats.holm([0.01, 0.04, 0.03]) == pytest.approx([0.03, 0.06, 0.06])


@pytest.mark.parametrize(
    ("v", "df_star", "label"),
    [(0.04, 1, "negligible"), (0.2, 1, "small"), (0.3, 1, "medium"), (0.25, 4, "large")],
)
def test_interpret_cramers_v_uses_cohen_thresholds_by_df(v, df_star, label):
    assert stats.interpret_cramers_v(v, df_star) == label


def test_compare_groups_detects_separated_groups():
    rng = np.random.default_rng(0)
    df = pl.DataFrame(
        {
            "value": np.concatenate([rng.normal(10, 1, 500), rng.normal(50, 1, 500)]),
            "group": ["low"] * 500 + ["high"] * 500,
            "cases": [1] * 1000,
        }
    )

    result = stats.compare_groups(df, "value", "group", order=["low", "high"])

    assert result["kruskal"]["epsilon_squared"] > 0.7
    assert result["chosen_test"] in {"anova", "welch_anova", "kruskal_wallis"}
    assert set(result["assumptions"]["normality"]) == {"low", "high"}
    assert result["posthoc"][0]["pair"] == ["low", "high"]


def test_compare_groups_finds_nothing_in_identical_groups():
    values = list(range(100))
    df = pl.DataFrame({"value": values * 2, "group": ["a"] * 100 + ["b"] * 100, "cases": [1] * 200})

    result = stats.compare_groups(df, "value", "group", order=["a", "b"])

    assert result["kruskal"]["epsilon_squared"] == pytest.approx(0.0, abs=1e-9)
    assert result["kruskal"]["p_value"] == pytest.approx(1.0)


def test_kendall_tau_b_on_ordered_categories():
    df = pl.DataFrame(
        {"x": ["low", "mid", "high", "?"] * 10, "y": ["L", "M", "H", "H"] * 10, "cases": [1] * 40}
    )

    result = stats.kendall(df, "x", "y", ["low", "mid", "high"], ["L", "M", "H"])

    assert result["tau_b"] == pytest.approx(1.0)
    assert result["n"] == 30
    assert result["excluded_cases"] == 10


def test_common_months_keeps_months_present_in_every_year():
    df = pl.DataFrame({"year": [2020, 2020, 2021, 2021, 2021], "month": [1, 7, 1, 2, 7]})

    assert stats.common_months(df) == [1, 7]


def poisson_frame(rng, base: float, ratio: float, dispersion: float | None = None) -> pl.DataFrame:
    records = []
    for year, factor in [(2021, 1.0), (2022, ratio)]:
        for month in range(1, 13):
            mean = base * factor * (1 + 0.1 * (month % 3))
            if dispersion is None:
                count = rng.poisson(mean)
            else:
                count = rng.negative_binomial(dispersion, dispersion / (dispersion + mean))
            records += [{"year": year, "month": month, "cases": 1}] * int(count)
    return pl.DataFrame(records)


def test_yearly_counts_recovers_rate_ratio():
    df = poisson_frame(np.random.default_rng(1), base=2000, ratio=2.0)

    result = stats.yearly_counts(df, months=list(range(1, 13)))

    assert result["model"] == "poisson"
    assert result["converged"] is True
    ratio = result["rate_ratios"][0]
    assert ratio["year"] == 2022
    assert ratio["ci_low"] < 2.0 < ratio["ci_high"]


def test_yearly_counts_switches_to_negative_binomial_when_overdispersed():
    df = poisson_frame(np.random.default_rng(2), base=2000, ratio=1.0, dispersion=5)

    result = stats.yearly_counts(df, months=list(range(1, 13)))

    assert result["assumptions"]["dispersion"]["value"] > 1.5
    assert result["model"] == "negative_binomial"
    assert result["converged"] is True
    # Data drawn with NB size 5, i.e. alpha = 1 / 5.
    assert 0.1 < result["alpha"] < 0.4


def test_build_report_adjusts_every_primary_p_value(clean_like_frame):
    report = stats.build_report(clean_like_frame)

    primary = report["chi_square"] + report["ordinal"] + [report["risk_by_year"]]
    age = report["age_by_risk"]
    assert all(r["p_adjusted"] >= r["p_value"] for r in [*primary, age])
    assert age["p_value"] == age["primary"]["p_value"]


def test_build_report_excludes_structural_and_unknown_values(clean_like_frame):
    report = stats.build_report(clean_like_frame)

    disability = next(r for r in report["chi_square"] if r["row"] == "disability")
    collected = clean_like_frame.filter(pl.col("disability") != "No recogida en esta versión")
    assert disability["n"] == collected.height
    assert disability["excluded_cases"] == clean_like_frame.height - collected.height


def test_build_report_sensitivity_uses_only_new_cases(clean_like_frame):
    report = stats.build_report(clean_like_frame)

    new_cases = clean_like_frame.filter(pl.col("attention_status") == "Nuevo").height
    sensitivity = report["chi_square_new_cases"]
    assert {r["n"] + r["excluded_cases"] for r in sensitivity} == {new_cases}
    assert "attention_status" not in {r["row"] for r in sensitivity}


def test_build_report_models_complete_years_and_keeps_all_years_as_sensitivity(clean_like_frame):
    report = stats.build_report(clean_like_frame)

    assert report["yearly_counts"]["years"] == [2021, 2022]
    assert report["yearly_counts"]["months"] == list(range(1, 13))
    assert report["yearly_counts_all_years"]["years"] == [2020, 2021, 2022]
    assert report["yearly_counts_all_years"]["months"] == [1, 2, 7]
    assert report["age_by_risk"]["kruskal"]["effect"] in {"small", "medium", "large"}


def test_complete_years_have_all_twelve_months():
    df = pl.DataFrame({"year": [2020] * 3 + [2021] * 12, "month": [1, 2, 7, *range(1, 13)]})

    assert stats.complete_years(df) == [2021]


def test_yearly_counts_flags_the_year_that_breaks_the_seasonal_pattern():
    records = []
    for year in (2021, 2022, 2023):
        for month in range(1, 13):
            count = 1000 + 100 * month
            if year == 2022:
                count = 2300 - 100 * month
            records += [{"year": year, "month": month, "cases": count}]

    result = stats.yearly_counts(pl.DataFrame(records), months=list(range(1, 13)))

    residuals = result["assumptions"]["residuals_by_year"]
    worst = max(residuals, key=lambda r: r["mean_abs_pearson"])
    assert worst["year"] == 2022
