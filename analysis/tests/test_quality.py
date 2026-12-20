import json
from datetime import date

import polars as pl

from cem import quality
from cem.ingest import standardize


def frame(**columns) -> pl.DataFrame:
    return pl.DataFrame(columns)


def test_null_counts_reports_only_columns_with_nulls():
    df = frame(a=[1, None, None], b=["x", "y", "z"])

    assert quality.null_counts(df) == {"a": 2}


def test_sentinel_counts_by_year_counts_each_sentinel():
    df = frame(
        year=[2020, 2020, 2021],
        disability=["Sin información", "No", "Sin información"],
        modality=["No recogida en esta versión", "Ninguna indicada", "Ninguna indicada"],
    )

    assert quality.sentinel_counts_by_year(df) == [
        {"column": "disability", "sentinel": "Sin información", "year": 2020, "count": 1},
        {"column": "disability", "sentinel": "Sin información", "year": 2021, "count": 1},
        {"column": "modality", "sentinel": "No recogida en esta versión", "year": 2020, "count": 1},
    ]


def test_constant_columns():
    df = frame(sex=["Mujer", "Mujer"], age=[1, 2])

    assert quality.constant_columns(df) == ["sex"]


def test_duplicate_summary_counts_rows_and_groups():
    df = frame(a=[1, 1, 1, 2, 2, 3])

    assert quality.duplicate_summary(df) == {"rows": 5, "groups": 2}


def test_case_variants_groups_values_that_differ_only_in_case():
    df = frame(bond=["Vínculo Relacional de Pareja", "Vínculo relacional de pareja", "Otro"])

    assert quality.case_variants(df) == {
        "bond": [["Vínculo Relacional de Pareja", "Vínculo relacional de pareja"]]
    }


def test_consistency_checks_flags_each_rule():
    df = frame(
        year=[2020, 2021, 2020],
        month=[1, 2, 3],
        intake_date=[date(2020, 1, 5), date(2020, 2, 1), date(2020, 4, 1)],
        age=[0, 30, 101],
        age_group=["0 a 17 años", "0 a 17 años", "60 años a más"],
    )

    assert quality.consistency_checks(df) == {
        "date_year_mismatch": 1,
        "date_month_mismatch": 1,
        "age_group_mismatch": 1,
        "age_zero": 1,
        "age_100_plus": 1,
    }


def test_conditional_unknowns_crosstab():
    df = frame(
        prior_complaint=["No", "No", "Sí"],
        prior_protection=["Sin información", "Sin información", "No"],
    )

    assert quality.crosstab(df, "prior_complaint", "prior_protection") == [
        {"prior_complaint": "No", "prior_protection": "Sin información", "count": 2},
        {"prior_complaint": "Sí", "prior_protection": "No", "count": 1},
    ]


def test_build_report_is_json_serializable(source_frame):
    report = quality.build_report(standardize(source_frame))

    assert report["rows"] == 3
    assert report["months_by_year"] == {"2020": [1], "2021": [1]}
    assert "sex" in report["constant_columns"]
    json.dumps(report)
