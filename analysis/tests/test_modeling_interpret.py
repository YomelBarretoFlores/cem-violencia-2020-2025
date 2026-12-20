import numpy as np
import pytest
from conftest import make_modeling_frame

from cem.modeling import data, interpret, pipelines
from cem.modeling.config import ModelingConfig

CONFIG = ModelingConfig(n_jobs=1, min_frequency=0.01)


@pytest.fixture(scope="module")
def fitted():
    df = make_modeling_frame(n=3000)
    X, y = data.model_frame(df[:2000])
    X_test, y_test = data.model_frame(df[2000:])
    pipe = pipelines.build_pipeline("logistic_regression", CONFIG).fit(X, y)
    return pipe, X_test, y_test


def test_subsample_indices_are_fixed_sorted_and_unique():
    first = interpret.subsample_indices(1000, 200, seed=42)
    again = interpret.subsample_indices(1000, 200, seed=42)

    assert first.tolist() == again.tolist()
    assert len(set(first.tolist())) == 200
    assert first.tolist() == sorted(first.tolist())
    assert interpret.subsample_indices(50, 200, seed=42).tolist() == list(range(50))


def test_permutation_importance_works_on_original_columns_with_forms_as_one_group(fitted):
    pipe, X_test, y_test = fitted

    result = interpret.permutation_importance_groups(pipe, X_test, y_test, repeats=3, seed=42)

    names = [row["feature"] for row in result]
    assert sorted(names) == sorted(data.FEATURES)
    assert names.count("aggression_forms") == 1
    assert result == sorted(result, key=lambda r: -r["importance_mean"])


def test_permutation_importance_ranks_planted_signals_above_noise(fitted):
    pipe, X_test, y_test = fitted

    result = interpret.permutation_importance_groups(pipe, X_test, y_test, repeats=3, seed=42)

    scores = {row["feature"]: row["importance_mean"] for row in result}
    assert scores["aggression_forms"] > 0.05
    assert scores["violence_type"] > scores["paid_work"]
    assert abs(scores["paid_work"]) < 0.02


def test_permutation_importance_is_reproducible(fitted):
    pipe, X_test, y_test = fitted

    first = interpret.permutation_importance_groups(pipe, X_test, y_test, repeats=2, seed=42)
    again = interpret.permutation_importance_groups(pipe, X_test, y_test, repeats=2, seed=42)

    assert first == again


def test_odds_ratios_are_exp_of_coefficient_differences_against_leve(fitted):
    pipe, _, _ = fitted
    names = list(pipe.named_steps["prep"].get_feature_names_out())
    coef = pipe.named_steps["model"].coef_

    result = interpret.odds_ratios(pipe, top=5)

    severo = result["contrasts"]["Severo_vs_Leve"]
    assert len(severo) == 5
    for row in severo:
        j = names.index(row["feature"])
        assert row["log_odds_ratio"] == pytest.approx(coef[2, j] - coef[0, j])
        assert row["odds_ratio"] == pytest.approx(np.exp(coef[2, j] - coef[0, j]))
    assert [abs(r["log_odds_ratio"]) for r in severo] == sorted(
        (abs(r["log_odds_ratio"]) for r in severo), reverse=True
    )
    moderado = result["contrasts"]["Moderado_vs_Leve"]
    j = names.index(moderado[0]["feature"])
    assert moderado[0]["log_odds_ratio"] == pytest.approx(coef[1, j] - coef[0, j])


def test_odds_ratios_find_the_planted_strangulation_effect_and_report_the_age_scale(fitted):
    pipe, _, _ = fitted

    result = interpret.odds_ratios(pipe, top=15)

    row = next(
        r for r in result["contrasts"]["Severo_vs_Leve"] if "Estrangulamiento" in r["feature"]
    )
    assert row["odds_ratio"] > 1.5
    assert result["age_sd_years"] == pytest.approx(
        pipe.named_steps["prep"].named_transformers_["age"].scale_[0]
    )
