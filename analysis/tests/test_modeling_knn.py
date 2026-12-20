import numpy as np
import pytest
from conftest import make_modeling_frame
from sklearn.model_selection import GridSearchCV
from sklearn.neighbors import KNeighborsClassifier

from cem.modeling import data, knn, tuning
from cem.modeling.config import ModelingConfig
from cem.modeling.pipelines import FORMS_VARIANTS, build_pipeline

CLASSES = np.array(["Leve", "Moderado", "Severo"])


def continuous_problem(seed: int = 0):
    rng = np.random.default_rng(seed)
    X = rng.normal(size=(500, 6))
    y = rng.integers(0, 3, 500)
    X[:, 0] += y
    return X[:350], y[:350], X[350:], y[350:]


@pytest.mark.parametrize("metric", ["euclidean", "manhattan"])
def test_shared_neighbour_votes_equal_scikit_learn_for_every_k_and_weighting(metric):
    X, y, X_test, _ = continuous_problem()
    ks, weightings = [3, 15, 41], ["uniform", "distance"]

    predictions = knn.predict_grid(X, y, X_test, metric, ks, weightings)

    assert set(predictions) == {(k, w) for k in ks for w in weightings}
    for (k, weights), predicted in predictions.items():
        reference = KNeighborsClassifier(n_neighbors=k, weights=weights, metric=metric)
        assert predicted.tolist() == reference.fit(X, y).predict(X_test).tolist(), (k, weights)


def test_distance_weighting_lets_exact_matches_override_the_majority():
    X = np.array([[0.0], [0.0], [1.0], [1.0], [1.0]])
    y = np.array([0, 0, 1, 1, 1])
    query = np.array([[0.0]])

    votes = knn.predict_grid(X, y, query, "euclidean", [5], ["uniform", "distance"])

    assert votes[(5, "uniform")].tolist() == [1]
    assert votes[(5, "distance")].tolist() == [0]


def test_ties_go_to_the_lowest_class_like_scikit_learn():
    X = np.array([[0.0], [1.0]])
    y = np.array([0, 1])

    votes = knn.predict_grid(X, y, np.array([[0.5]]), "euclidean", [2], ["uniform"])

    assert votes[(2, "uniform")].tolist() == [0]


SMALL = ModelingConfig(
    n_splits=3,
    n_jobs=1,
    min_frequency=0.01,
    knn_grid={
        "model__n_neighbors": [5, 15],
        "model__weights": ["uniform", "distance"],
        "model__metric": ["euclidean", "manhattan"],
        "prep__forms": ["multi_hot", "category_counts"],
    },
)


def test_knn_tuning_covers_the_full_grid_and_agrees_with_scikit_learn_grid_search():
    X, y = data.model_frame(make_modeling_frame(n=900))
    cv = tuning.make_cv(SMALL)

    tuned = knn.tune_knn(X, y, cv, SMALL)

    grid = {
        key: [FORMS_VARIANTS[v]() for v in values] if key == "prep__forms" else values
        for key, values in SMALL.knn_grid.items()
    }
    search = GridSearchCV(build_pipeline("knn", SMALL), grid, scoring="f1_macro", cv=cv)
    reference = search.fit(X, y)

    summary = tuning.summarize_search(tuned)
    chosen = tuned.best_estimator.get_params()
    assert tuned.n_candidates == 16
    assert len(tuned.fold_scores) == 3
    assert summary["best_params"]["prep__forms"] in {"multi_hot", "category_counts"}
    assert chosen["model__n_neighbors"] == summary["best_params"]["model__n_neighbors"]
    assert max(tuned.candidate_means) == pytest.approx(reference.best_score_, abs=0.02)
