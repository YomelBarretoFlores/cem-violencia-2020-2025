"""Hyperparameter search: one shared stratified CV, macro-F1 as the primary metric."""

import math
import time

import numpy as np
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV, StratifiedKFold

from cem.modeling.config import ModelingConfig
from cem.modeling.knn import tune_knn
from cem.modeling.pipelines import FORMS_VARIANTS, build_pipeline
from cem.modeling.tuned import SCORING, Tuned, summarize_search

__all__ = ["Tuned", "make_cv", "resolve_grid", "summarize_search", "tune"]

# Distance models skip train scores: predicting the training folds multiplies their cost.
WITH_TRAIN_SCORES = {"logistic_regression", "random_forest", "hist_gradient_boosting"}


def make_cv(config: ModelingConfig) -> StratifiedKFold:
    return StratifiedKFold(n_splits=config.n_splits, shuffle=True, random_state=config.seed)


def resolve_grid(grid: dict[str, list]) -> dict[str, list]:
    """Forms variants are named in the config and instantiated here."""
    return {
        key: [FORMS_VARIANTS[v]() for v in values] if key == "prep__forms" else list(values)
        for key, values in grid.items()
    }


def tune(name: str, X, y, cv: StratifiedKFold, config: ModelingConfig) -> Tuned:
    if name == "knn":
        return tune_knn(X, y, cv, config)
    grid, iterations = _space(name, config)
    common = {
        "scoring": SCORING,
        "cv": cv,
        "n_jobs": config.n_jobs,
        "refit": True,
        "return_train_score": name in WITH_TRAIN_SCORES,
        "error_score": "raise",
    }
    estimator = build_pipeline(name, config)
    if iterations is None:
        search = GridSearchCV(estimator, resolve_grid(grid), **common)
    else:
        size = math.prod(len(values) for values in grid.values())
        search = RandomizedSearchCV(
            estimator,
            resolve_grid(grid),
            n_iter=min(iterations, size),
            random_state=config.seed,
            **common,
        )
    start = time.perf_counter()
    search.fit(X, y)
    seconds = time.perf_counter() - start
    return _from_search(name, search, seconds)


def _from_search(name: str, search, seconds: float) -> Tuned:
    results, best = search.cv_results_, search.best_index_
    train = results.get("mean_train_score")
    return Tuned(
        name=name,
        search=type(search).__name__,
        best_params=dict(search.best_params_),
        best_estimator=search.best_estimator_,
        fold_scores=[float(results[f"split{i}_test_score"][best]) for i in range(search.n_splits_)],
        candidate_means=[float(m) for m in np.asarray(results["mean_test_score"])],
        train_score=float(train[best]) if train is not None else None,
        seconds=seconds,
    )


def _space(name: str, config: ModelingConfig) -> tuple[dict[str, list], int | None]:
    return {
        "logistic_regression": (config.logistic_grid, None),
        "random_forest": (config.forest_grid, config.forest_iterations),
        "hist_gradient_boosting": (config.boosting_grid, config.boosting_iterations),
    }[name]
