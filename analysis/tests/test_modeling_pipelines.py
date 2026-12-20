import numpy as np
import pandas as pd
import polars as pl
import pytest
from conftest import make_modeling_frame
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.metrics import f1_score

from cem.modeling import data, pipelines
from cem.modeling.config import ModelingConfig
from cem.schema import EDUCATION_ORDER, RISK_ORDER

TINY = ModelingConfig(sample_size=1200, n_splits=3, n_jobs=1, min_frequency=0.01)


@pytest.fixture(scope="module")
def frames():
    df = make_modeling_frame(n=1800)
    train, test = df[:1200], df[1200:]
    return (*data.model_frame(train), *data.model_frame(test), df)


@pytest.mark.parametrize("name", pipelines.MODEL_NAMES)
def test_pipeline_fits_and_returns_ordered_class_probabilities(frames, name):
    X, y, X_test, _, _ = frames[:5]

    fitted = pipelines.build_pipeline(name, TINY).fit(X, y)

    proba = fitted.predict_proba(X_test)
    assert list(fitted.classes_) == RISK_ORDER
    assert proba.shape == (len(X_test), 3)
    assert np.allclose(proba.sum(axis=1), 1.0)


@pytest.mark.parametrize("name", pipelines.MODEL_NAMES)
def test_excluded_columns_never_reach_the_model(frames, name):
    X, y, X_test, _, df = frames
    leaky = df.to_pandas()
    pipe = pipelines.build_pipeline(name, TINY).fit(X, y)
    wide = pipelines.build_pipeline(name, TINY).fit(leaky.iloc[:1200][list(leaky.columns)], y)

    prep = pipe.named_steps["prep"]
    assert list(pipe.feature_names_in_) == data.FEATURES
    used = {c for _, _, cols in prep.transformers_ if cols != "drop" for c in cols}
    assert used <= set(data.FEATURES)
    output_names = " ".join(prep.get_feature_names_out())
    assert not any(column in output_names for column in data.EXCLUDED)
    wide_names = " ".join(wide.named_steps["prep"].get_feature_names_out())
    assert not any(column in wide_names for column in data.EXCLUDED)
    assert np.allclose(pipe.predict_proba(X_test), wide.predict_proba(leaky.iloc[1200:]))


def test_unseen_categories_and_forms_at_prediction_time_do_not_fail(frames):
    X, y, X_test, _, _ = frames[:5]
    unseen = X_test.copy()
    unseen["department"] = "Tacna"
    unseen["aggression_forms"] = [np.array(["Sexual - Pornografía"], dtype=object)] * len(unseen)

    for name in pipelines.MODEL_NAMES:
        fitted = pipelines.build_pipeline(name, TINY).fit(X, y)
        assert fitted.predict_proba(unseen).shape == (len(unseen), 3)


def test_preprocessing_vocabulary_comes_from_training_rows_only():
    df = make_modeling_frame(n=800)
    train = df.filter(~pl.col("aggression_forms").list.contains("Sexual - Violación sexual"))
    X, y = data.model_frame(train)

    fitted = pipelines.build_pipeline("logistic_regression", TINY).fit(X, y)

    forms = fitted.named_steps["prep"].named_transformers_["forms"]
    assert "Sexual - Violación sexual" not in forms.vocabulary_
    assert len(forms.vocabulary_) == 5


def test_class_weights_are_balanced_except_for_knn():
    for name in ["logistic_regression", "random_forest", "hist_gradient_boosting"]:
        model = pipelines.build_pipeline(name, TINY).named_steps["model"]
        assert model.class_weight == "balanced"
    assert (
        "class_weight"
        not in pipelines.build_pipeline("knn", TINY).named_steps["model"].get_params()
    )


def test_one_hot_groups_rare_levels_into_one_column(frames):
    X, y = frames[:2]
    X = X.copy()
    X.loc[X.index[:3], "department"] = "Rarotonga"

    fitted = pipelines.build_pipeline("logistic_regression", TINY).fit(X, y)

    names = list(fitted.named_steps["prep"].get_feature_names_out())
    assert not any(name.endswith("Rarotonga") for name in names)
    assert "onehot__department_infrequent_sklearn" in names


def test_tree_models_code_education_with_the_declared_order_and_basic_special_last(frames):
    X, y = frames[:2]
    probe = X.iloc[:3].copy()
    probe["education_level"] = ["Sin nivel", "Maestría / Doctorado", "Básica especial"]

    for name in ["random_forest", "hist_gradient_boosting"]:
        prep = pipelines.build_pipeline(name, TINY).fit(X, y).named_steps["prep"]
        codes = prep.named_transformers_["education"].transform(probe[["education_level"]])
        assert codes.ravel().tolist() == [0, len(EDUCATION_ORDER) - 1, len(EDUCATION_ORDER)]


def test_boosting_treats_exactly_the_nominal_block_as_categorical():
    model = pipelines.build_pipeline("hist_gradient_boosting", TINY).named_steps["model"]

    assert list(model.categorical_features) == list(range(len(data.NOMINAL)))


def test_age_is_scaled_for_distance_and_linear_models(frames):
    X, y = frames[:2]

    for name in ["knn", "logistic_regression"]:
        prep = pipelines.build_pipeline(name, TINY).fit(X, y).named_steps["prep"]
        age = prep.named_transformers_["age"].transform(X[["age"]])
        assert age.mean() == pytest.approx(0.0, abs=1e-6)
        assert age.std() == pytest.approx(1.0, abs=1e-6)


@pytest.mark.parametrize("strategy", ["most_frequent", "stratified"])
def test_baselines_are_dummy_classifiers_with_a_fixed_seed(strategy):
    baseline = pipelines.build_pipeline(f"dummy_{strategy}", TINY)

    assert isinstance(baseline, DummyClassifier)
    assert baseline.strategy == strategy
    assert baseline.random_state == 42


def test_most_frequent_baseline_scores_below_a_tuned_signal_model(frames):
    X, y, X_test, y_test, _ = frames
    baseline = clone(pipelines.build_pipeline("dummy_most_frequent", TINY)).fit(X, y)
    forest = pipelines.build_pipeline("random_forest", TINY).fit(X, y)

    baseline_f1 = f1_score(y_test, baseline.predict(X_test), average="macro")
    forest_f1 = f1_score(y_test, forest.predict(X_test), average="macro")

    assert forest_f1 > baseline_f1 + 0.15


def test_unknown_model_name_is_rejected():
    with pytest.raises(ValueError, match="Unknown model: nope"):
        pipelines.build_pipeline("nope", TINY)


def test_pandas_frames_keep_forms_as_a_single_column(frames):
    X = frames[0]

    assert isinstance(X, pd.DataFrame)
    assert X.columns.tolist().count("aggression_forms") == 1
