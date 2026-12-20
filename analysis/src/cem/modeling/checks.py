"""Model assumption checks: each returns plain numbers so the report can state its verdict."""

import itertools

import numpy as np
import pandas as pd
import polars as pl
from sklearn.base import clone
from sklearn.model_selection import (
    StratifiedKFold,
    cross_val_score,
    cross_validate,
    train_test_split,
)
from sklearn.preprocessing import SplineTransformer

from cem import stats
from cem.modeling.config import ModelingConfig
from cem.modeling.data import NOMINAL, ORDINAL
from cem.modeling.metrics import nadeau_bengio
from cem.modeling.pipelines import build_pipeline

# A gain below this in macro-F1 or log-loss is too small to matter for these decisions.
PRACTICAL_GAIN = 0.005


def age_linearity(X, y, cv, config: ModelingConfig, lr_params: dict) -> dict:
    """Logistic regression assumes age is linear in the log-odds; a spline relaxes that."""
    linear = build_pipeline("logistic_regression", config).set_params(**lr_params)
    spline = clone(linear).set_params(
        prep__age=SplineTransformer(n_knots=5, degree=3, knots="quantile", include_bias=False)
    )
    scoring = {"f1": "f1_macro", "log_loss": "neg_log_loss"}
    scores = {
        label: cross_validate(est, X, y, cv=cv, scoring=scoring, n_jobs=config.n_jobs)
        for label, est in [("linear", linear), ("spline", spline)]
    }
    summary = {
        label: {
            "macro_f1_mean": float(r["test_f1"].mean()),
            "log_loss_mean": float(-r["test_log_loss"].mean()),
            "fold_macro_f1": r["test_f1"].tolist(),
        }
        for label, r in scores.items()
    }
    gain_f1 = summary["spline"]["macro_f1_mean"] - summary["linear"]["macro_f1_mean"]
    gain_log_loss = summary["linear"]["log_loss_mean"] - summary["spline"]["log_loss_mean"]
    return {
        **summary,
        "gain_macro_f1": gain_f1,
        "gain_log_loss": gain_log_loss,
        "nadeau_bengio_macro_f1": nadeau_bengio(
            scores["spline"]["test_f1"], scores["linear"]["test_f1"]
        ),
        "practical_gain": PRACTICAL_GAIN,
        "linear_adequate": bool(gain_f1 < PRACTICAL_GAIN and gain_log_loss < PRACTICAL_GAIN),
    }


def predictor_association(df: pl.DataFrame, top: int) -> dict:
    """Pairwise Cramér's V among categorical predictors: the multicollinearity check."""
    features = [*NOMINAL, ORDINAL]
    rarest = {f: int(df[f].value_counts()["count"].min()) for f in features}
    pairs = []
    for a, b in itertools.combinations(features, 2):
        # chi_square pools rare levels of its row variable only; V is symmetric, so put the
        # variable with the rarest level in the rows.
        row, col = (a, b) if rarest[a] <= rarest[b] else (b, a)
        result = stats.chi_square(df, row, col)
        pairs.append({"a": a, "b": b, "cramers_v": result["cramers_v"], "effect": result["effect"]})
    matrix = {f: {g: 1.0 if f == g else 0.0 for g in features} for f in features}
    for pair in pairs:
        matrix[pair["a"]][pair["b"]] = matrix[pair["b"]][pair["a"]] = pair["cramers_v"]
    ranked = sorted(pairs, key=lambda p: -p["cramers_v"])
    return {
        "features": features,
        "matrix": matrix,
        "top_pairs": ranked[:top],
        "max_cramers_v": ranked[0]["cramers_v"],
    }


def bond_vs_detail(df: pl.DataFrame) -> dict:
    result = stats.chi_square(df, "aggressor_bond", "aggressor_bond_detail")
    keys = ["row", "col", "n", "dof", "cramers_v", "effect"]
    return {k: result[k] for k in keys}


def learning_curve(estimator, X: pd.DataFrame, y, sizes, config: ModelingConfig) -> dict:
    """CV macro-F1 on nested-size stratified subsamples: does more data still help?"""
    cv = StratifiedKFold(n_splits=config.n_splits, shuffle=True, random_state=config.seed)
    points = []
    for size in sorted({min(s, len(X)) for s in sizes}):
        if size < len(X):
            rows, _ = train_test_split(
                np.arange(len(X)), train_size=size, stratify=y, random_state=config.seed
            )
            rows = np.sort(rows)
        else:
            rows = np.arange(len(X))
        scores = cross_val_score(
            clone(estimator),
            X.iloc[rows],
            np.asarray(y)[rows],
            cv=cv,
            scoring="f1_macro",
            n_jobs=config.n_jobs,
        )
        points.append(
            {
                "n": int(size),
                "train_rows_per_fold": int(size * (config.n_splits - 1) / config.n_splits),
                "macro_f1_mean": float(scores.mean()),
                "macro_f1_std": float(scores.std(ddof=1)),
            }
        )
    last_step = (
        points[-1]["macro_f1_mean"] - points[-2]["macro_f1_mean"] if len(points) > 1 else 0.0
    )
    return {
        "points": points,
        "gain_last_step": last_step,
        "practical_gain": PRACTICAL_GAIN,
        "sample_sufficient": bool(last_step < PRACTICAL_GAIN),
    }


def overfit_gap(summary: dict) -> dict | None:
    train = summary["train_macro_f1_mean"]
    if train is None:
        return None
    cv = summary["cv_macro_f1_mean"]
    return {"train_macro_f1": train, "cv_macro_f1": cv, "gap": train - cv}
