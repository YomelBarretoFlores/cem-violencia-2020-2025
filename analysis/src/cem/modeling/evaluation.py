"""Fit on the tuning sample and score on the out-of-time test set."""

import time
from dataclasses import dataclass

import numpy as np
from sklearn.base import BaseEstimator
from sklearn.metrics import log_loss

from cem.modeling.config import ModelingConfig
from cem.modeling.metrics import calibration_bins, classification_report
from cem.schema import RISK_ORDER

SEVERE = RISK_ORDER[-1]


@dataclass
class Evaluated:
    fitted: BaseEstimator
    metrics: dict
    predictions: np.ndarray


def fit_and_evaluate(
    estimator: BaseEstimator, X, y, X_test, y_test, config: ModelingConfig
) -> Evaluated:
    start = time.perf_counter()
    fitted = estimator.fit(X, y)
    fit_seconds = time.perf_counter() - start

    if list(fitted.classes_) != RISK_ORDER:
        raise ValueError(f"Class order {list(fitted.classes_)} does not match {RISK_ORDER}")
    start = time.perf_counter()
    probabilities = fitted.predict_proba(X_test)
    predict_seconds = time.perf_counter() - start
    # Labels come from the same probabilities so log-loss and metrics describe one prediction.
    predictions = np.asarray(RISK_ORDER)[probabilities.argmax(axis=1)]

    severe = RISK_ORDER.index(SEVERE)
    metrics = {
        **classification_report(y_test, predictions),
        "log_loss": float(log_loss(y_test, probabilities, labels=RISK_ORDER)),
        "calibration_severo": calibration_bins(
            np.asarray(y_test) == SEVERE, probabilities[:, severe], config.calibration_bins
        ),
        "fit_seconds": fit_seconds,
        "predict_seconds": predict_seconds,
        "n_test": int(len(y_test)),
    }
    return Evaluated(fitted, metrics, predictions)
