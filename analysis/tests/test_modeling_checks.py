import json

import numpy as np
import polars as pl
import pytest
from conftest import make_modeling_frame

from cem.modeling import checks, data, pipelines, tuning
from cem.modeling.config import ModelingConfig

CONFIG = ModelingConfig(n_splits=3, n_jobs=1, min_frequency=0.01)


def shuffled_age(df: pl.DataFrame) -> pl.DataFrame:
    return df.with_columns(pl.col("age").shuffle(seed=3))


def test_age_linearity_flags_a_u_shaped_effect_that_a_linear_term_cannot_capture():
    X, y = data.model_frame(make_modeling_frame(n=4000))

    result = checks.age_linearity(X, y, tuning.make_cv(CONFIG), CONFIG, {"model__alpha": 1.0})

    assert result["spline"]["log_loss_mean"] < result["linear"]["log_loss_mean"]
    assert result["gain_log_loss"] > checks.PRACTICAL_GAIN
    assert result["linear_adequate"] is False
    json.dumps(result, allow_nan=False)


def test_age_linearity_accepts_a_linear_term_when_age_carries_no_signal():
    X, y = data.model_frame(shuffled_age(make_modeling_frame(n=4000)))

    result = checks.age_linearity(X, y, tuning.make_cv(CONFIG), CONFIG, {"model__alpha": 1.0})

    assert result["linear_adequate"] is True


def test_predictor_association_ranks_a_planted_dependency_first():
    df = make_modeling_frame(n=2000).with_columns(
        pl.when(pl.col("age") % 10 < 9)
        .then(pl.col("prior_complaint"))
        .otherwise(pl.col("paid_work"))
        .alias("paid_work")
    )

    result = checks.predictor_association(df, top=3)

    first = result["top_pairs"][0]
    assert {first["a"], first["b"]} == {"prior_complaint", "paid_work"}
    assert first["cramers_v"] > 0.7
    assert len(result["top_pairs"]) == 3
    assert (
        result["matrix"]["paid_work"]["prior_complaint"]
        == result["matrix"]["prior_complaint"]["paid_work"]
    )
    assert result["matrix"]["month"]["month"] == 1.0
    assert set(result["features"]) == set(data.NOMINAL) | {data.ORDINAL}


def test_bond_and_its_detail_are_almost_perfectly_associated_when_nested():
    result = checks.bond_vs_detail(make_modeling_frame(n=1500))

    assert result["cramers_v"] == pytest.approx(1.0, abs=0.01)
    assert result["row"] == "aggressor_bond"
    assert result["col"] == "aggressor_bond_detail"


def test_learning_curve_clamps_sizes_to_the_available_rows_and_improves_with_data():
    X, y = data.model_frame(make_modeling_frame(n=1500))
    estimator = pipelines.build_pipeline("logistic_regression", CONFIG)

    curve = checks.learning_curve(estimator, X, y, (150, 600, 5000), CONFIG)

    assert [point["n"] for point in curve["points"]] == [150, 600, 1500]
    assert curve["points"][-1]["macro_f1_mean"] > curve["points"][0]["macro_f1_mean"]
    last_step = curve["points"][-1]["macro_f1_mean"] - curve["points"][-2]["macro_f1_mean"]
    assert curve["gain_last_step"] == pytest.approx(last_step)
    assert curve["sample_sufficient"] is (last_step < checks.PRACTICAL_GAIN)


def test_overfit_gap_is_train_minus_cv_and_none_without_train_scores():
    assert checks.overfit_gap({"train_macro_f1_mean": 0.9, "cv_macro_f1_mean": 0.6}) == {
        "train_macro_f1": 0.9,
        "cv_macro_f1": 0.6,
        "gap": pytest.approx(0.3),
    }
    assert checks.overfit_gap({"train_macro_f1_mean": None, "cv_macro_f1_mean": 0.6}) is None


def test_predictor_association_survives_a_single_row_level_in_either_variable():
    df = make_modeling_frame(n=2000).with_columns(
        pl.when(pl.int_range(pl.len()) == 0)
        .then(pl.lit("Sin información"))
        .otherwise(pl.col("prior_protection"))
        .alias("prior_protection")
    )

    result = checks.predictor_association(df, top=45)

    assert len(result["top_pairs"]) == 45
    assert all(np.isfinite(p["cramers_v"]) for p in result["top_pairs"])
    assert result["matrix"]["violence_type"]["prior_protection"] == pytest.approx(
        result["matrix"]["prior_protection"]["violence_type"]
    )
