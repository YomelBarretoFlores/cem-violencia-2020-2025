"""One Pipeline per model: preprocessing always lives inside, so CV fits it on training folds."""

import numpy as np
from sklearn.base import BaseEstimator
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler

from cem.modeling.config import ModelingConfig
from cem.modeling.data import FORMS, NOMINAL, NUMERIC, ORDINAL
from cem.modeling.forms import FormsCategoryCounts, FormsEncoder
from cem.schema import EDUCATION_ORDER

MODEL_NAMES = ["knn", "random_forest", "logistic_regression", "hist_gradient_boosting"]
BASELINE_NAMES = ["dummy_most_frequent", "dummy_stratified"]
FORMS_VARIANTS = {"multi_hot": FormsEncoder, "category_counts": FormsCategoryCounts}
# "Básica especial" has no rank on the schooling ladder, so ordinal codes put it after the ladder.
EDUCATION_CODES = [[*EDUCATION_ORDER, "Básica especial"]]


def _one_hot(config: ModelingConfig) -> OneHotEncoder:
    return OneHotEncoder(
        handle_unknown="ignore",
        min_frequency=config.min_frequency,
        sparse_output=False,
        dtype=np.float32,
    )


def _ordinal(categories="auto") -> OrdinalEncoder:
    # Unseen levels become NaN, which both forests and boosting handle natively.
    return OrdinalEncoder(
        categories=categories,
        handle_unknown="use_encoded_value",
        unknown_value=np.nan,
        dtype=np.float32,
    )


def _distance_preprocessing(config: ModelingConfig) -> ColumnTransformer:
    """Scaled and one-hot inputs for models that read distances or linear weights."""
    return ColumnTransformer(
        [
            ("onehot", _one_hot(config), [*NOMINAL, ORDINAL]),
            ("age", StandardScaler(), [NUMERIC]),
            ("forms", FormsEncoder(), [FORMS]),
        ],
        sparse_threshold=0.0,
    )


def _tree_preprocessing() -> ColumnTransformer:
    """Integer codes; the nominal block comes first so boosting can flag it as categorical."""
    return ColumnTransformer(
        [
            ("nominal", _ordinal(), NOMINAL),
            ("education", _ordinal(EDUCATION_CODES), [ORDINAL]),
            ("age", "passthrough", [NUMERIC]),
            ("forms", FormsEncoder(), [FORMS]),
        ],
        sparse_threshold=0.0,
    )


def build_pipeline(name: str, config: ModelingConfig) -> BaseEstimator:
    seed = config.seed
    if name == "knn":
        model = KNeighborsClassifier(n_neighbors=15)
        return Pipeline([("prep", _distance_preprocessing(config)), ("model", model)])
    if name == "logistic_regression":
        model = LogisticRegression(class_weight="balanced", max_iter=1000, random_state=seed)
        return Pipeline([("prep", _distance_preprocessing(config)), ("model", model)])
    if name == "random_forest":
        model = RandomForestClassifier(
            n_estimators=200, class_weight="balanced", n_jobs=1, random_state=seed
        )
        return Pipeline([("prep", _tree_preprocessing()), ("model", model)])
    if name == "hist_gradient_boosting":
        model = HistGradientBoostingClassifier(
            class_weight="balanced",
            categorical_features=list(range(len(NOMINAL))),
            early_stopping=True,
            max_iter=300,
            random_state=seed,
        )
        return Pipeline([("prep", _tree_preprocessing()), ("model", model)])
    if name in BASELINE_NAMES:
        return DummyClassifier(strategy=name.removeprefix("dummy_"), random_state=seed)
    raise ValueError(f"Unknown model: {name}")
