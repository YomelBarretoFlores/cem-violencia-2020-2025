import json

import polars as pl
import pytest
from conftest import make_modeling_frame

from cem.modeling import data
from cem.modeling.config import ModelingConfig
from cem.modeling.report import build_report
from cem.pipeline import STAGES, Paths, models_stage
from cem.schema import RISK_ORDER

SMALL = ModelingConfig(
    sample_size=1500,
    n_splits=3,
    n_jobs=1,
    min_frequency=0.01,
    logistic_grid={"model__alpha": [1.0, 10.0]},
    knn_grid={
        "model__n_neighbors": [5, 15],
        "model__weights": ["uniform"],
        "model__metric": ["euclidean"],
        "prep__forms": ["multi_hot", "category_counts"],
    },
    forest_grid={
        "model__n_estimators": [30],
        "model__max_depth": [5, None],
        "model__min_samples_leaf": [1, 5],
    },
    boosting_grid={
        "model__learning_rate": [0.1],
        "model__max_leaf_nodes": [7, 15],
        "model__min_samples_leaf": [20],
    },
    forest_iterations=2,
    boosting_iterations=2,
    learning_curve_sizes=(300, 700, 1500),
    n_bootstrap=60,
    permutation_rows=400,
    permutation_repeats=2,
    top_odds_ratios=5,
    top_association_pairs=4,
)
MODELS = ["knn", "random_forest", "logistic_regression", "hist_gradient_boosting"]


@pytest.fixture(scope="module")
def frame() -> pl.DataFrame:
    return make_modeling_frame(n=4000)


@pytest.fixture(scope="module")
def report(frame) -> dict:
    return build_report(frame, SMALL)


def test_report_is_valid_json_without_nan(report):
    json.dumps(report, allow_nan=False)


def test_window_split_and_sample_sizes_follow_the_config(frame, report):
    dev, test = data.split_window(frame, SMALL)

    assert report["data"]["development_rows"] == dev.height
    assert report["data"]["test_rows"] == test.height
    assert report["data"]["tuning_sample_rows"] == 1500
    assert report["data"]["window"] == {"start": 202107, "end": 202512, "test_year": 2025}
    assert set(report["data"]["class_shares"]) == {"development", "tuning_sample", "test"}


def test_features_and_exclusions_are_documented_and_disjoint(report):
    features = report["features"]

    assert features["used"] == data.FEATURES
    assert {row["column"] for row in features["excluded"]} == set(data.EXCLUDED)
    assert all(row["reason"] for row in features["excluded"])
    assert features["bond_vs_detail"]["cramers_v"] > 0.9


def test_department_without_information_is_kept_as_a_category(report):
    policy = report["data"]["department_policy"]

    assert policy["action"] == "kept as a category"
    assert policy["development_rows"] >= 0


def test_every_model_and_baseline_has_test_metrics_and_timings(report):
    for name in [*MODELS, "dummy_most_frequent", "dummy_stratified"]:
        result = report["test"][name]
        assert 0.0 <= result["macro_f1"] <= 1.0
        assert result["per_class"]["Severo"]["recall"] >= 0.0
        assert set(result["per_class"]) == set(RISK_ORDER)
        assert result["quadratic_weighted_kappa"] <= 1.0
        assert result["log_loss"] > 0
        assert len(result["calibration_severo"]) == 10
        assert result["fit_seconds"] >= 0 and result["predict_seconds"] >= 0
        assert sum(map(sum, result["confusion_matrix"]["matrix"])) == report["data"]["test_rows"]


def test_tuned_models_beat_the_most_frequent_baseline_out_of_time(report):
    floor = report["test"]["dummy_most_frequent"]["macro_f1"]

    for name in MODELS:
        assert report["test"][name]["macro_f1"] > floor + 0.1, name


def test_comparisons_against_knn_cover_the_other_three_models(report):
    comparisons = report["comparisons_vs_knn"]

    assert set(comparisons) == {"random_forest", "logistic_regression", "hist_gradient_boosting"}
    for result in comparisons.values():
        assert result["bootstrap"]["n_bootstrap"] == 60
        assert result["bootstrap"]["ci_low"] <= result["bootstrap"]["ci_high"]
        assert result["nadeau_bengio"]["dof"] == SMALL.n_splits - 1
        assert 0.0 <= result["nadeau_bengio"]["p_value"] <= 1.0


def test_tuning_records_the_same_fold_count_and_the_knn_forms_choice(report):
    for name in MODELS:
        assert len(report["tuning"][name]["fold_scores"]) == SMALL.n_splits
    assert report["tuning"]["knn"]["best_params"]["prep__forms"] in {"multi_hot", "category_counts"}
    assert "no class weighting" in report["tuning"]["knn"]["class_weight"]
    assert report["tuning"]["random_forest"]["class_weight"] == "balanced"


def test_assumption_checks_are_recorded(report):
    checks = report["assumptions"]

    assert "linear_adequate" in checks["logistic_age_linearity"]
    assert len(checks["predictor_association"]["top_pairs"]) == 4
    assert [p["n"] for p in checks["knn_learning_curve"]["points"]] == [300, 700, 1500]
    assert set(checks["overfitting"]) == {"random_forest", "hist_gradient_boosting"}
    assert checks["overfitting"]["random_forest"]["gap"] >= 0


def test_interpretation_covers_all_original_columns_and_the_lr_odds_ratios(report):
    importance = report["interpretation"]["permutation_importance"]

    assert importance["rows"] == 400
    for name in MODELS:
        assert [r["feature"] for r in importance["models"][name]].count("aggression_forms") == 1
        assert len(importance["models"][name]) == len(data.FEATURES)
    odds = report["interpretation"]["logistic_odds_ratios"]
    assert set(odds["contrasts"]) == {"Severo_vs_Leve", "Moderado_vs_Leve"}
    assert len(odds["contrasts"]["Severo_vs_Leve"]) == 5


def test_limitations_and_missing_data_evidence_are_in_the_report(report):
    text = " ".join(report["limitations"])

    assert "risk assessment" in text and "individual decisions" in text
    assert "independence" in text and "shift" in text
    missing = report["missing_data"]
    assert missing["imputation"].startswith("none")
    assert "department" in missing["sentinel_counts"]


def test_excluded_leaky_column_does_not_inflate_the_scores(frame, report):
    assert frame.filter(pl.col("femicide_attempt") == "Sí")["risk_level"].unique().to_list() == [
        "Severo"
    ]
    assert report["test"]["random_forest"]["macro_f1"] < 0.95


def test_models_stage_reads_clean_parquet_and_writes_the_report(frame, tmp_path):
    paths = Paths(root=tmp_path)
    paths.clean_parquet.parent.mkdir(parents=True)
    frame.write_parquet(paths.clean_parquet)
    messages: list[str] = []

    models_stage(paths, messages.append, config=SMALL)

    written = json.loads(paths.models_report.read_text(encoding="utf-8"))
    assert paths.models_report == tmp_path / "reports" / "models.json"
    assert written["data"]["tuning_sample_rows"] == 1500
    assert messages


def test_models_stage_is_registered():
    assert STAGES["models"] is models_stage
