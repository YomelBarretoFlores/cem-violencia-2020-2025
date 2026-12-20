"""KNN tuning that finds the neighbours once per fold and reads every k and weighting from them.

A GridSearchCV over k x weights x metric x forms re-runs the brute-force search for each
candidate although the 101 nearest neighbours already contain the 5, 15, 31 and 51 nearest.
Sharing them cuts the Manhattan cost, which dominates the run, by the size of the k x weights
grid. Final fits and test predictions still use scikit-learn's KNeighborsClassifier.
"""

import itertools
import time

import numpy as np
from joblib import Parallel, delayed
from sklearn.base import clone
from sklearn.metrics import f1_score
from sklearn.neighbors import NearestNeighbors

from cem.modeling.config import ModelingConfig
from cem.modeling.pipelines import FORMS_VARIANTS, build_pipeline
from cem.modeling.tuned import Tuned


def _vote_weights(distances: np.ndarray, weighting: str) -> np.ndarray:
    if weighting == "uniform":
        return np.ones_like(distances)
    with np.errstate(divide="ignore"):
        weights = 1.0 / distances
    exact = distances == 0
    # An exact match outvotes everything else, as in scikit-learn.
    matched = exact.any(axis=1)
    weights[matched] = exact[matched].astype(float)
    return weights


def predict_grid(X_train, y_train, X_test, metric: str, ks, weightings) -> dict:
    """Predictions for every (k, weighting) pair from one neighbour search at max(k)."""
    classes, codes = np.unique(y_train, return_inverse=True)
    search = NearestNeighbors(n_neighbors=max(ks), metric=metric, algorithm="brute")
    distances, indices = search.fit(X_train).kneighbors(X_test)
    neighbour_codes = codes[indices]
    predictions = {}
    for k, weighting in itertools.product(ks, weightings):
        weights = _vote_weights(distances[:, :k], weighting)
        votes = np.stack(
            [(weights * (neighbour_codes[:, :k] == c)).sum(axis=1) for c in range(len(classes))],
            axis=1,
        )
        predictions[(k, weighting)] = classes[votes.argmax(axis=1)]
    return predictions


def _score_fold(X, y, fold, variant: str, metric: str, ks, weightings, config: ModelingConfig):
    train, test = fold
    prep = clone(build_pipeline("knn", config).named_steps["prep"])
    prep.set_params(forms=FORMS_VARIANTS[variant]())
    X_train = prep.fit_transform(X.iloc[train])
    X_test = prep.transform(X.iloc[test])
    predictions = predict_grid(X_train, y[train], X_test, metric, ks, weightings)
    return {
        key: float(f1_score(y[test], predicted, average="macro"))
        for key, predicted in predictions.items()
    }


def tune_knn(X, y, cv, config: ModelingConfig) -> Tuned:
    grid = config.knn_grid
    ks, weightings = grid["model__n_neighbors"], grid["model__weights"]
    folds = list(cv.split(X, y))
    tasks = list(itertools.product(grid["prep__forms"], grid["model__metric"], range(len(folds))))
    start = time.perf_counter()
    scored = Parallel(n_jobs=config.n_jobs)(
        delayed(_score_fold)(X, y, folds[i], variant, metric, ks, weightings, config)
        for variant, metric, i in tasks
    )
    seconds = time.perf_counter() - start

    candidates: dict[tuple, list[float]] = {}
    for (variant, metric, _), result in zip(tasks, scored, strict=True):
        for (k, weighting), score in result.items():
            candidates.setdefault((variant, metric, k, weighting), []).append(score)
    best = max(candidates, key=lambda key: np.mean(candidates[key]))
    variant, metric, k, weighting = best
    best_params = {
        "model__n_neighbors": k,
        "model__weights": weighting,
        "model__metric": metric,
        "prep__forms": FORMS_VARIANTS[variant](),
    }
    return Tuned(
        name="knn",
        search="SharedNeighbourGrid",
        best_params=best_params,
        best_estimator=build_pipeline("knn", config).set_params(**best_params),
        fold_scores=candidates[best],
        candidate_means=[float(np.mean(s)) for s in candidates.values()],
        train_score=None,
        seconds=seconds,
    )
