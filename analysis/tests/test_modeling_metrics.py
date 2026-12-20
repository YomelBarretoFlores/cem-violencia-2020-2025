import numpy as np
import pytest
from scipy import stats as sps
from sklearn.metrics import f1_score

from cem.modeling import metrics

Y = np.array(["Leve", "Leve", "Moderado", "Severo", "Severo", "Severo"])
PRED = np.array(["Leve", "Moderado", "Moderado", "Severo", "Severo", "Leve"])


def test_classification_report_matches_hand_computed_values():
    report = metrics.classification_report(Y, PRED)

    assert report["macro_f1"] == pytest.approx((0.5 + 2 / 3 + 0.8) / 3)
    assert report["balanced_accuracy"] == pytest.approx((0.5 + 1.0 + 2 / 3) / 3)
    assert report["per_class"]["Leve"] == {
        "precision": 0.5,
        "recall": 0.5,
        "f1": 0.5,
        "support": 2,
    }
    assert report["per_class"]["Severo"]["recall"] == pytest.approx(2 / 3)
    assert report["confusion_matrix"]["labels"] == ["Leve", "Moderado", "Severo"]
    assert report["confusion_matrix"]["matrix"] == [[1, 1, 0], [0, 1, 0], [1, 0, 2]]


def test_quadratic_weighted_kappa_known_values():
    assert metrics.quadratic_weighted_kappa(Y, Y) == pytest.approx(1.0)
    assert metrics.quadratic_weighted_kappa(Y, PRED) == pytest.approx(4 / 9)
    extremes = metrics.quadratic_weighted_kappa(
        np.array(["Leve", "Severo"]), np.array(["Severo", "Leve"])
    )
    assert extremes == pytest.approx(-1.0)


def test_quadratic_weighted_kappa_penalises_distant_errors_more_than_adjacent_ones():
    truth = np.array(["Leve", "Moderado", "Severo"] * 10)
    adjacent = np.array(["Moderado", "Severo", "Moderado"] * 10)
    distant = np.array(["Severo", "Leve", "Leve"] * 10)

    assert metrics.quadratic_weighted_kappa(truth, adjacent) > metrics.quadratic_weighted_kappa(
        truth, distant
    )


def test_calibration_bins_hold_counts_mean_probability_and_observed_rate():
    y = np.array([0, 1, 1, 1])
    p = np.array([0.05, 0.05, 0.95, 0.95])

    bins = metrics.calibration_bins(y, p, n_bins=10)

    assert len(bins) == 10
    assert bins[0] == {
        "low": 0.0,
        "high": 0.1,
        "n": 2,
        "mean_predicted": pytest.approx(0.05),
        "observed_rate": 0.5,
    }
    assert bins[9]["n"] == 2
    assert bins[9]["observed_rate"] == 1.0
    assert bins[4] == {
        "low": 0.4,
        "high": 0.5,
        "n": 0,
        "mean_predicted": None,
        "observed_rate": None,
    }


def test_calibration_puts_probability_one_in_the_last_bin():
    bins = metrics.calibration_bins(np.array([1]), np.array([1.0]), n_bins=10)

    assert bins[9]["n"] == 1


def test_macro_f1_from_counts_matches_scikit_learn():
    rng = np.random.default_rng(0)
    truth = rng.integers(0, 3, 500)
    pred = np.where(rng.random(500) < 0.6, truth, rng.integers(0, 3, 500))
    counts = np.bincount(truth * 3 + pred, minlength=9).reshape(3, 3)

    assert metrics.macro_f1_from_counts(counts) == pytest.approx(
        f1_score(truth, pred, average="macro")
    )


def balanced_labels(n_per_class: int = 100) -> np.ndarray:
    return np.repeat(["Leve", "Moderado", "Severo"], n_per_class)


def test_bootstrap_difference_is_exact_for_perfect_versus_constant_predictions():
    y = balanced_labels()
    perfect = y.copy()
    constant = np.full(y.shape, "Leve")

    result = metrics.paired_bootstrap_f1_diff(y, perfect, constant, n_boot=200, seed=42)

    assert result["observed_difference"] == pytest.approx(1.0 - 1 / 6)
    assert result["ci_low"] > 0.7
    assert result["ci_low"] <= result["observed_difference"] <= result["ci_high"]
    assert result["excludes_zero"] is True


def test_bootstrap_difference_of_identical_predictions_is_exactly_zero():
    y = balanced_labels()
    pred = np.roll(y, 5)

    result = metrics.paired_bootstrap_f1_diff(y, pred, pred.copy(), n_boot=100, seed=42)

    assert (result["observed_difference"], result["ci_low"], result["ci_high"]) == (0.0, 0.0, 0.0)
    assert result["excludes_zero"] is False


def test_bootstrap_is_deterministic_for_a_fixed_seed_and_varies_with_the_seed():
    rng = np.random.default_rng(1)
    y = balanced_labels()
    a = np.where(rng.random(y.size) < 0.7, y, "Leve")
    b = np.where(rng.random(y.size) < 0.6, y, "Leve")

    first = metrics.paired_bootstrap_f1_diff(y, a, b, n_boot=300, seed=42)
    again = metrics.paired_bootstrap_f1_diff(y, a, b, n_boot=300, seed=42)
    other = metrics.paired_bootstrap_f1_diff(y, a, b, n_boot=300, seed=7)

    assert first == again
    assert first["ci_low"] != other["ci_low"]


def test_nadeau_bengio_matches_the_closed_form():
    model = np.array([0.52, 0.53, 0.54, 0.53, 0.53])
    knn = np.array([0.51, 0.51, 0.51, 0.51, 0.51])
    # differences 0.01 0.02 0.03 0.02 0.02: mean 0.02, sample variance 5e-5, k=5
    expected_t = 0.02 / np.sqrt((1 / 5 + 1 / 4) * 5e-5)

    result = metrics.nadeau_bengio(model, knn)

    assert result["mean_difference"] == pytest.approx(0.02)
    assert result["t_statistic"] == pytest.approx(expected_t)
    assert expected_t == pytest.approx(4.21637, abs=1e-4)
    assert result["dof"] == 4
    assert result["p_value"] == pytest.approx(2 * sps.t.sf(expected_t, 4))


def test_nadeau_bengio_is_more_conservative_than_the_naive_paired_t_test():
    model = np.array([0.52, 0.53, 0.54, 0.53, 0.53])
    knn = np.array([0.51, 0.51, 0.51, 0.51, 0.51])

    corrected = metrics.nadeau_bengio(model, knn)["p_value"]
    naive = sps.ttest_rel(model, knn).pvalue

    assert corrected > naive


def test_nadeau_bengio_with_identical_scores_has_no_evidence_of_a_difference():
    scores = np.array([0.5, 0.52, 0.51, 0.53, 0.5])

    result = metrics.nadeau_bengio(scores, scores)

    assert result["mean_difference"] == 0.0
    assert result["p_value"] == 1.0
