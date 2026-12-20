"""Result of one hyperparameter search, whichever way it was run."""

from dataclasses import dataclass

import numpy as np
from sklearn.base import BaseEstimator

from cem.modeling.pipelines import FORMS_VARIANTS

SCORING = "f1_macro"


@dataclass
class Tuned:
    name: str
    search: str
    best_params: dict
    best_estimator: BaseEstimator
    fold_scores: list[float]
    candidate_means: list[float]
    train_score: float | None
    seconds: float

    @property
    def n_candidates(self) -> int:
        return len(self.candidate_means)


def summarize_search(tuned: Tuned) -> dict:
    return {
        "search": tuned.search,
        "scoring": SCORING,
        "n_candidates": tuned.n_candidates,
        "best_params": {k: jsonable(v) for k, v in tuned.best_params.items()},
        "fold_scores": tuned.fold_scores,
        "cv_macro_f1_mean": float(np.mean(tuned.fold_scores)),
        "cv_macro_f1_std": float(np.std(tuned.fold_scores, ddof=1)),
        "train_macro_f1_mean": tuned.train_score,
        "search_seconds": tuned.seconds,
    }


def jsonable(value):
    for variant, cls in FORMS_VARIANTS.items():
        if isinstance(value, cls):
            return variant
    if isinstance(value, np.generic):
        return value.item()
    return value
