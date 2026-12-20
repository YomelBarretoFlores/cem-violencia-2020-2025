"""Model comparison report: KNN against RF, logistic regression and boosting, with baselines."""

import os
import time
from collections.abc import Callable
from dataclasses import asdict

import numpy as np
import polars as pl
import sklearn
from sklearn.base import clone

from cem.modeling import checks, data, interpret, notes, tuning
from cem.modeling.config import ModelingConfig
from cem.modeling.evaluation import Evaluated, fit_and_evaluate
from cem.modeling.metrics import nadeau_bengio, paired_bootstrap_f1_diff
from cem.modeling.pipelines import BASELINE_NAMES, MODEL_NAMES, build_pipeline
from cem.schema import RISK_ORDER, UNKNOWN

REFERENCE = "knn"
GAP_CHECKED = ["random_forest", "hist_gradient_boosting"]


def build_report(
    df: pl.DataFrame, config: ModelingConfig, log: Callable[[str], None] = lambda _: None
) -> dict:
    started = time.perf_counter()
    window = data.select_window(df, config)
    dev, test = data.split_window(df, config)
    sample = data.stratified_sample(dev, config.sample_size, data.TARGET, config.seed)
    X, y = data.model_frame(sample)
    X_test, y_test = data.model_frame(test)
    cv = tuning.make_cv(config)
    log(f"models: window {window.height:,} rows, dev {dev.height:,}, test {test.height:,}")

    tuned = {}
    for name in MODEL_NAMES:
        tuned[name] = tuning.tune(name, X, y, cv, config)
        mean = float(np.mean(tuned[name].fold_scores))
        log(f"tuned {name}: {tuned[name].seconds:.0f}s, CV macro-F1 {mean:.4f}")
    summaries = {name: tuning.summarize_search(t) for name, t in tuned.items()}
    for name, summary in summaries.items():
        summary["class_weight"] = notes.CLASS_WEIGHT[name]
        summary["preprocessing"] = notes.PREPROCESSING[name]

    assumptions = _assumptions(dev, X, y, cv, config, tuned, summaries)
    log("assumption checks done")

    evaluated = _final_evaluation(tuned, X, y, X_test, y_test, config)
    log("test-set evaluation done")

    return {
        "config": asdict(config),
        "environment": {"cpu_count": os.cpu_count(), "scikit_learn": sklearn.__version__},
        "data": _data_section(window, dev, test, sample, config),
        "features": _features_section(dev),
        "missing_data": data.missing_data_summary(window),
        "tuning": summaries,
        "assumptions": assumptions,
        "test": {name: e.metrics for name, e in evaluated.items()},
        "comparisons_vs_knn": _comparisons(evaluated, summaries, y_test, config),
        "interpretation": _interpretation(evaluated, X_test, y_test, config),
        "limitations": notes.LIMITATIONS,
        "total_seconds": time.perf_counter() - started,
    }


def _data_section(window, dev, test, sample, config: ModelingConfig) -> dict:
    def unknown_rows(frame: pl.DataFrame) -> int:
        return int((frame["department"] == UNKNOWN).sum())

    return {
        "window": {
            "start": config.start_period,
            "end": config.end_period,
            "test_year": config.test_year,
        },
        "target": data.TARGET,
        "target_order": RISK_ORDER,
        "window_rows": window.height,
        "development_rows": dev.height,
        "test_rows": test.height,
        "tuning_sample_rows": sample.height,
        "class_shares": {
            "development": data.class_shares(dev, RISK_ORDER),
            "tuning_sample": data.class_shares(sample, RISK_ORDER),
            "test": data.class_shares(test, RISK_ORDER),
        },
        "department_policy": {
            "action": "kept as a category",
            "reason": notes.DEPARTMENT_POLICY,
            "development_rows": unknown_rows(dev),
            "test_rows": unknown_rows(test),
        },
    }


def _features_section(dev: pl.DataFrame) -> dict:
    return {
        "used": data.FEATURES,
        "excluded": [{"column": c, "reason": r} for c, r in data.EXCLUDED.items()],
        "bond_vs_detail": checks.bond_vs_detail(dev),
    }


def _assumptions(dev, X, y, cv, config: ModelingConfig, tuned, summaries) -> dict:
    knn = clone(tuned[REFERENCE].best_estimator)
    return {
        "logistic_age_linearity": checks.age_linearity(
            X, y, cv, config, tuned["logistic_regression"].best_params
        ),
        "predictor_association": checks.predictor_association(dev, config.top_association_pairs),
        "knn_learning_curve": checks.learning_curve(knn, X, y, config.learning_curve_sizes, config),
        "overfitting": {name: checks.overfit_gap(summaries[name]) for name in GAP_CHECKED},
    }


def _final_evaluation(tuned, X, y, X_test, y_test, config: ModelingConfig) -> dict[str, Evaluated]:
    evaluated = {}
    for name in [*MODEL_NAMES, *BASELINE_NAMES]:
        estimator = (
            clone(tuned[name].best_estimator) if name in tuned else build_pipeline(name, config)
        )
        # The search ran with one thread per candidate; the final fit may use every core.
        if "model__n_jobs" in estimator.get_params():
            estimator.set_params(model__n_jobs=config.n_jobs)
        evaluated[name] = fit_and_evaluate(estimator, X, y, X_test, y_test, config)
    return evaluated


def _comparisons(evaluated, summaries, y_test, config: ModelingConfig) -> dict:
    knn = evaluated[REFERENCE]
    return {
        name: {
            "bootstrap": paired_bootstrap_f1_diff(
                y_test,
                evaluated[name].predictions,
                knn.predictions,
                config.n_bootstrap,
                config.seed,
            ),
            "nadeau_bengio": nadeau_bengio(
                summaries[name]["fold_scores"], summaries[REFERENCE]["fold_scores"]
            ),
        }
        for name in MODEL_NAMES
        if name != REFERENCE
    }


def _interpretation(evaluated, X_test, y_test, config: ModelingConfig) -> dict:
    rows = interpret.subsample_indices(len(X_test), config.permutation_rows, config.seed)
    X_sub, y_sub = X_test.iloc[rows], y_test[rows]
    return {
        "permutation_importance": {
            "rows": int(len(rows)),
            "repeats": config.permutation_repeats,
            "metric": "macro-F1 drop on the out-of-time test subsample",
            "models": {
                name: interpret.permutation_importance_groups(
                    evaluated[name].fitted, X_sub, y_sub, config.permutation_repeats, config.seed
                )
                for name in MODEL_NAMES
            },
        },
        "logistic_odds_ratios": interpret.odds_ratios(
            evaluated["logistic_regression"].fitted, config.top_odds_ratios
        ),
    }
