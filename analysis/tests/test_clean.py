import polars as pl

from cem import clean
from cem.ingest import standardize
from cem.schema import NOT_APPLICABLE, NOT_COLLECTED, UNKNOWN


def test_unify_case_keeps_most_frequent_spelling():
    df = pl.DataFrame({"bond": ["Pareja Actual", "pareja actual", "pareja actual", "Otro"]})

    out = clean.unify_case(df, ["bond"])

    assert out["bond"].to_list() == ["pareja actual", "pareja actual", "pareja actual", "Otro"]


def test_unknown_protection_without_prior_complaint_is_not_applicable():
    df = pl.DataFrame(
        {
            "prior_complaint": ["No", "Sí", "No"],
            "prior_protection": [UNKNOWN, UNKNOWN, "No"],
        }
    )

    out = clean.recode_not_applicable(df)

    assert out["prior_protection"].to_list() == [NOT_APPLICABLE, UNKNOWN, "No"]


def test_fully_unknown_months_are_marked_not_collected():
    df = pl.DataFrame(
        {
            "year": [2020, 2020, 2021, 2021],
            "month": [1, 1, 1, 1],
            "disability": [UNKNOWN, UNKNOWN, UNKNOWN, "No"],
        }
    )

    out = clean.mark_uncollected(df, "disability")

    assert out["disability"].to_list() == [NOT_COLLECTED, NOT_COLLECTED, UNKNOWN, "No"]


def test_split_forms_returns_list_and_drops_placeholder():
    forms = ["Física - Empujones; Psicológica - Gritos", "Sin forma marcada"]
    df = pl.DataFrame({"aggression_forms": forms})

    out = clean.split_forms(df)

    assert out["aggression_forms"].to_list() == [["Física - Empujones", "Psicológica - Gritos"], []]


def test_clean_preserves_rows_and_cases_and_drops_constant_columns(source_frame):
    raw = standardize(source_frame)

    out = clean.clean(raw)

    assert out.height == raw.height
    assert out["cases"].sum() == raw["cases"].sum()
    for dropped in clean.DROPPED_COLUMNS:
        assert dropped not in out.columns
    assert out.schema["aggression_forms"] == pl.List(pl.String)


def test_changes_counts_rows_changed_per_column():
    before = pl.DataFrame({"a": ["x", "y", "z"], "b": ["1", "2", "3"], "gone": [1, 2, 3]})
    after = pl.DataFrame({"a": ["x", "Y", "Z"], "b": ["1", "2", "3"]})

    assert clean.changes(before, after) == {"a": 2}
