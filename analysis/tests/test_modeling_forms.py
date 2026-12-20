import numpy as np
import pandas as pd
import pytest

from cem.modeling.forms import FormsCategoryCounts, FormsEncoder


def forms_frame(rows: list[list[str]]) -> pd.DataFrame:
    return pd.DataFrame({"aggression_forms": [np.array(r, dtype=object) for r in rows]})


TRAIN = [
    ["Física - Puñetazos", "Psicológica - Gritos e insultos"],
    [],
    ["Sexual - Violación sexual", "Física - Puñetazos"],
]


def test_multi_hot_columns_follow_the_sorted_training_vocabulary_plus_no_form():
    encoder = FormsEncoder().fit(forms_frame(TRAIN))

    out = encoder.transform(forms_frame(TRAIN))

    assert list(encoder.get_feature_names_out()) == [
        "Física - Puñetazos",
        "Psicológica - Gritos e insultos",
        "Sexual - Violación sexual",
        "no_form",
    ]
    assert out.tolist() == [[1, 1, 0, 0], [0, 0, 0, 1], [1, 0, 1, 0]]


def test_vocabulary_is_learned_in_fit_only_and_unseen_forms_are_ignored():
    encoder = FormsEncoder().fit(forms_frame(TRAIN))

    out = encoder.transform(
        forms_frame([["Física - Puñetazos", "Económica - Control de ingresos"]])
    )

    assert out.shape == (1, 4)
    assert out.tolist() == [[1, 0, 0, 0]]
    assert "Económica - Control de ingresos" not in encoder.vocabulary_


def test_a_row_with_only_unseen_forms_is_all_zero_and_not_flagged_as_no_form():
    encoder = FormsEncoder().fit(forms_frame(TRAIN))

    out = encoder.transform(forms_frame([["Económica - Control de ingresos"]]))

    assert out.tolist() == [[0, 0, 0, 0]]


def test_category_counts_use_the_prefix_before_the_separator():
    encoder = FormsCategoryCounts().fit(forms_frame(TRAIN))
    rows = [["Física - Puñetazos", "Física - Patadas", "Sexual - Violación sexual"], []]

    out = encoder.transform(forms_frame(rows))

    assert list(encoder.get_feature_names_out()) == ["Física", "Psicológica", "Sexual"]
    assert out.tolist() == [[2, 0, 1], [0, 0, 0]]


def test_category_counts_ignore_categories_unseen_in_fit():
    encoder = FormsCategoryCounts().fit(forms_frame(TRAIN))

    out = encoder.transform(forms_frame([["Económica - Control de ingresos"]]))

    assert out.tolist() == [[0, 0, 0]]


@pytest.mark.parametrize("encoder_class", [FormsEncoder, FormsCategoryCounts])
def test_encoders_accept_a_series_and_python_lists(encoder_class):
    series = pd.Series([["Física - Puñetazos"], []])

    out = encoder_class().fit(series).transform(series)

    assert out.shape[0] == 2
