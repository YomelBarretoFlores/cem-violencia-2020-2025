from dataclasses import dataclass, field
from typing import Any

RANDOM_STATE = 42


@dataclass(frozen=True)
class ModelingConfig:
    """Everything that sizes the run; the defaults are the real run, tests shrink them."""

    # Disability is only collected from 2021-07, so the window starts there.
    start_period: int = 202107
    end_period: int = 202512
    test_year: int = 2025
    sample_size: int = 100_000
    n_splits: int = 5
    min_frequency: float = 0.001
    n_jobs: int = -1
    seed: int = RANDOM_STATE

    logistic_grid: dict[str, list[Any]] = field(
        default_factory=lambda: {"model__alpha": [0.1, 1.0, 10.0, 100.0]}
    )
    knn_grid: dict[str, list[Any]] = field(
        default_factory=lambda: {
            "model__n_neighbors": [5, 15, 31, 51, 101],
            "model__weights": ["uniform", "distance"],
            "model__metric": ["euclidean", "manhattan"],
            "prep__forms": ["multi_hot", "category_counts"],
        }
    )
    forest_grid: dict[str, list[Any]] = field(
        default_factory=lambda: {
            "model__n_estimators": [200, 300],
            "model__max_depth": [10, 15, 20, None],
            "model__min_samples_leaf": [1, 3, 5, 10, 20],
            "model__max_features": ["sqrt", 0.3, 0.5],
        }
    )
    boosting_grid: dict[str, list[Any]] = field(
        default_factory=lambda: {
            "model__learning_rate": [0.03, 0.05, 0.1],
            "model__max_leaf_nodes": [15, 31, 63],
            "model__min_samples_leaf": [20, 50, 100],
            "model__l2_regularization": [0.0, 1.0, 10.0],
        }
    )
    forest_iterations: int = 10
    boosting_iterations: int = 12

    learning_curve_sizes: tuple[int, ...] = (10_000, 25_000, 50_000, 100_000)
    n_bootstrap: int = 1000
    permutation_rows: int = 20_000
    permutation_repeats: int = 3
    calibration_bins: int = 10
    top_odds_ratios: int = 15
    top_association_pairs: int = 10
