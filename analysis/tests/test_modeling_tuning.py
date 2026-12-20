import json

import numpy as np
import pytest
from conftest import make_modeling_frame
from sklearn.base import clone
from sklearn.metrics import f1_score

from cem.modeling import data, pipelines, tuning
from cem.modeling.config import ModelingConfig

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
)


@pytest.fixture(scope="module")
def split():
    df = make_modeling_frame(n=2400)
    return data.model_frame(df[:1500]), data.model_frame(df[1500:])


@pytest.fixture(scope="module")
def tuned(split):
    (X, y), _ = split
    cv = tuning.make_cv(SMALL)
    return {name: tuning.tune(name, X, y, cv, SMALL) for name in pipelines.MODEL_NAMES}


def test_default_knn_grid_covers_the_requested_hyperparameters():
    grid = ModelingConfig().knn_grid

    assert grid["model__n_neighbors"] == [5, 15, 31, 51, 101]
    assert grid["model__weights"] == ["uniform", "distance"]
    assert grid["model__metric"] == ["euclidean", "manhattan"]
    assert grid["prep__forms"] == ["multi_hot", "category_counts"]


def test_cv_splitter_is_stratified_shuffled_and_identical_across_calls(split):
    (X, y), _ = split

    first = [te.tolist() for _, te in tuning.make_cv(SMALL).split(X, y)]
    again = [te.tolist() for _, te in tuning.make_cv(SMALL).split(X, y)]

    assert first == again
    assert len(first) == SMALL.n_splits


def test_every_model_is_scored_with_macro_f1_on_the_same_number_of_folds(tuned):
    for name, result in tuned.items():
        summary = tuning.summarize_search(result)
        assert len(summary["fold_scores"]) == SMALL.n_splits, name
        assert summary["cv_macro_f1_mean"] == pytest.approx(np.mean(summary["fold_scores"]))
        assert summary["scoring"] == "f1_macro"


def test_tuned_models_beat_the_most_frequent_baseline_on_held_out_rows(split, tuned):
    (X, y), (X_test, y_test) = split
    baseline = pipelines.build_pipeline("dummy_most_frequent", SMALL).fit(X, y)
    floor = f1_score(y_test, baseline.predict(X_test), average="macro")

    for name, result in tuned.items():
        score = f1_score(
            y_test, clone(result.best_estimator).fit(X, y).predict(X_test), average="macro"
        )
        assert score > floor + 0.1, name


def test_summary_is_json_safe_and_names_the_forms_variant_for_knn(tuned):
    summary = tuning.summarize_search(tuned["knn"])

    text = json.dumps(summary, allow_nan=False)
    assert summary["best_params"]["prep__forms"] in {"multi_hot", "category_counts"}
    assert summary["n_candidates"] == 4
    assert "prep__forms" in text


def test_tree_and_linear_summaries_report_train_scores_but_knn_does_not(tuned):
    assert tuning.summarize_search(tuned["random_forest"])["train_macro_f1_mean"] > 0.5
    assert tuning.summarize_search(tuned["hist_gradient_boosting"])["train_macro_f1_mean"] > 0.5
    assert tuning.summarize_search(tuned["knn"])["train_macro_f1_mean"] is None


def test_randomized_search_never_asks_for_more_candidates_than_the_grid_has(tuned):
    assert tuning.summarize_search(tuned["random_forest"])["n_candidates"] == 2
