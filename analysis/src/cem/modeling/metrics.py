"""Test-set metrics and the two model-versus-KNN comparisons."""

import numpy as np
from scipy import stats as sps
from sklearn.metrics import (
    balanced_accuracy_score,
    cohen_kappa_score,
    f1_score,
    precision_recall_fscore_support,
)
from sklearn.metrics import confusion_matrix as sk_confusion_matrix

from cem.schema import RISK_ORDER

K = len(RISK_ORDER)


def ordinal_codes(labels) -> np.ndarray:
    index = {label: i for i, label in enumerate(RISK_ORDER)}
    return np.array([index[x] for x in labels], dtype=np.int64)


def classification_report(y_true, y_pred) -> dict:
    precision, recall, f1, support = precision_recall_fscore_support(
        y_true, y_pred, labels=RISK_ORDER, average=None, zero_division=0
    )
    matrix = sk_confusion_matrix(y_true, y_pred, labels=RISK_ORDER)
    return {
        "macro_f1": float(f1_score(y_true, y_pred, labels=RISK_ORDER, average="macro")),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
        "per_class": {
            label: {
                "precision": float(precision[i]),
                "recall": float(recall[i]),
                "f1": float(f1[i]),
                "support": int(support[i]),
            }
            for i, label in enumerate(RISK_ORDER)
        },
        "confusion_matrix": {"labels": list(RISK_ORDER), "matrix": matrix.tolist()},
        "quadratic_weighted_kappa": quadratic_weighted_kappa(y_true, y_pred),
    }


def quadratic_weighted_kappa(y_true, y_pred) -> float:
    """Agreement that charges Leve-Severo mistakes four times an adjacent one."""
    return float(cohen_kappa_score(y_true, y_pred, labels=RISK_ORDER, weights="quadratic"))


def calibration_bins(y_true, probability, n_bins: int) -> list[dict]:
    """Uniform-width bins of a one-vs-rest probability; empty bins carry None, not NaN."""
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    index = np.minimum(np.digitize(probability, edges[1:-1]), n_bins - 1)
    bins = []
    for b in range(n_bins):
        mask = index == b
        n = int(mask.sum())
        bins.append(
            {
                "low": round(float(edges[b]), 10),
                "high": round(float(edges[b + 1]), 10),
                "n": n,
                "mean_predicted": float(probability[mask].mean()) if n else None,
                "observed_rate": float(np.mean(np.asarray(y_true)[mask])) if n else None,
            }
        )
    return bins


def macro_f1_from_counts(counts: np.ndarray) -> float:
    """Macro-F1 from a confusion matrix (rows true, columns predicted); empty classes score 0."""
    tp = np.diag(counts).astype(float)
    denominator = counts.sum(axis=0) + counts.sum(axis=1)
    f1 = np.divide(2 * tp, denominator, out=np.zeros_like(tp), where=denominator > 0)
    return float(f1.mean())


def paired_bootstrap_f1_diff(y_true, pred_a, pred_b, n_boot: int, seed: int) -> dict:
    """95% percentile CI of macro-F1(a) - macro-F1(b), resampling test rows jointly."""
    truth, a, b = ordinal_codes(y_true), ordinal_codes(pred_a), ordinal_codes(pred_b)
    cells = truth * K * K + a * K + b
    n = cells.size

    def difference(sample_cells: np.ndarray) -> float:
        joint = np.bincount(sample_cells, minlength=K**3).reshape(K, K, K)
        return macro_f1_from_counts(joint.sum(axis=2)) - macro_f1_from_counts(joint.sum(axis=1))

    rng = np.random.default_rng(seed)
    draws = np.array([difference(cells[rng.integers(0, n, n)]) for _ in range(n_boot)])
    low, high = np.percentile(draws, [2.5, 97.5])
    return {
        "n_bootstrap": n_boot,
        "seed": seed,
        "observed_difference": difference(cells),
        "ci_low": float(low),
        "ci_high": float(high),
        "excludes_zero": bool(low > 0 or high < 0),
    }


def nadeau_bengio(scores_a, scores_b) -> dict:
    """Corrected resampled t-test (Nadeau & Bengio, 2003) on paired k-fold scores.

    Folds share training data, so the naive paired t-test understates the variance; the
    correction adds the test/train size ratio 1/(k-1) to the 1/k term.
    """
    differences = np.asarray(scores_a, dtype=float) - np.asarray(scores_b, dtype=float)
    k = differences.size
    mean = float(differences.mean())
    variance = float(differences.var(ddof=1))
    if variance == 0.0:
        return {"k": k, "mean_difference": mean, "t_statistic": 0.0, "dof": k - 1, "p_value": 1.0}
    standard_error = np.sqrt((1 / k + 1 / (k - 1)) * variance)
    t = mean / standard_error
    return {
        "k": k,
        "mean_difference": mean,
        "t_statistic": float(t),
        "dof": k - 1,
        "p_value": float(2 * sps.t.sf(abs(t), k - 1)),
    }
