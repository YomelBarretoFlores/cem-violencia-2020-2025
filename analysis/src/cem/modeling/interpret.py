"""Model interpretation: permutation importance by original column and LR odds ratios."""

import numpy as np
from sklearn.inspection import permutation_importance
from sklearn.pipeline import Pipeline

from cem.schema import RISK_ORDER

CONTRASTS = {"Severo_vs_Leve": "Severo", "Moderado_vs_Leve": "Moderado"}


def subsample_indices(n: int, size: int, seed: int) -> np.ndarray:
    if size >= n:
        return np.arange(n)
    return np.sort(np.random.default_rng(seed).choice(n, size=size, replace=False))


def permutation_importance_groups(estimator, X, y, repeats: int, seed: int) -> list[dict]:
    """Drop in macro-F1 when one original column is shuffled.

    The pipeline takes original columns, so the forms list is shuffled as a single group; the
    same seed gives every model the same permutations.
    """
    result = permutation_importance(
        estimator, X, y, scoring="f1_macro", n_repeats=repeats, random_state=seed, n_jobs=1
    )
    rows = [
        {
            "feature": column,
            "importance_mean": float(result.importances_mean[i]),
            "importance_std": float(result.importances_std[i]),
        }
        for i, column in enumerate(X.columns)
    ]
    return sorted(rows, key=lambda r: -r["importance_mean"])


def odds_ratios(pipeline: Pipeline, top: int) -> dict:
    """exp(beta_k - beta_Leve) per encoded feature; only the differences are identified."""
    prep, model = pipeline.named_steps["prep"], pipeline.named_steps["model"]
    names = list(prep.get_feature_names_out())
    coefficients = {label: model.coef_[i] for i, label in enumerate(model.classes_)}
    contrasts = {}
    for key, label in CONTRASTS.items():
        log_or = coefficients[label] - coefficients[RISK_ORDER[0]]
        order = np.argsort(-np.abs(log_or))[:top]
        contrasts[key] = [
            {
                "feature": names[j],
                "log_odds_ratio": float(log_or[j]),
                "odds_ratio": float(np.exp(log_or[j])),
            }
            for j in order
        ]
    return {
        "contrasts": contrasts,
        "age_sd_years": float(prep.named_transformers_["age"].scale_[0]),
        "note": (
            "Odds ratios are per encoded column: one-hot levels have no reference category "
            "(ridge keeps them identified), and age is per one standard deviation."
        ),
    }
