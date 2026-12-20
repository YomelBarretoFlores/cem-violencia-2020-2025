import json

import polars as pl

from cem import export


def records() -> pl.DataFrame:
    return pl.DataFrame(
        {
            "year": [2021, 2021, 2022],
            "month": [1, 1, 2],
            "department": ["Lima", "Lima", "Cusco"],
            "violence_type": ["Física", "Física", "Sexual"],
            "risk_level": ["Leve", "Leve", "Severo"],
            "age_group": ["0 a 17 años", "18 a 59 años", "18 a 59 años"],
            "aggression_forms": [
                ["Física - Empujones", "Psicológica - Gritos"],
                [],
                ["Física - Empujones"],
            ],
            "cases": [1, 1, 1],
        }
    )


def decode(cube: dict) -> list[dict]:
    dims = cube["dimensions"]
    return [
        {**{d: cube["values"][d][row[i]] for i, d in enumerate(dims)}, "cases": row[-1]}
        for row in cube["rows"]
    ]


def test_cube_encodes_dimensions_and_sums_cases():
    cube = export.cube(records(), export.BASE_DIMENSIONS)

    decoded = decode(cube)
    assert sum(r["cases"] for r in decoded) == 3
    assert {
        "year": 2021,
        "month": 1,
        "department": "Lima",
        "violence_type": "Física",
        "risk_level": "Leve",
        "cases": 2,
    } in decoded


def test_breakdown_cube_adds_exactly_one_dimension():
    cube = export.cube(records(), [*export.BREAKDOWN_DIMENSIONS, "age_group"])

    assert cube["dimensions"][-1] == "age_group"
    assert sum(r["cases"] for r in decode(cube)) == 3


def test_forms_cube_counts_cases_with_each_form():
    cube = export.forms_cube(records())

    decoded = decode(cube)
    pushes = sum(r["cases"] for r in decoded if r["aggression_form"] == "Física - Empujones")
    assert pushes == 2
    assert cube["note"] == "cases_with_form"


def test_cubes_are_json_serializable():
    json.dumps(export.cube(records(), export.BASE_DIMENSIONS), allow_nan=False)


def test_build_artifacts_every_cube_adds_up_to_total_cases():
    df = records().with_columns(
        pl.lit("Vínculo relacional de pareja").alias("aggressor_bond"),
        pl.lit("Nuevo").alias("attention_status"),
        pl.lit("Sí").alias("prior_complaint"),
        pl.lit("Secundaria completa").alias("education_level"),
        pl.lit("No").alias("disability"),
        pl.lit("No").alias("paid_work"),
    )
    women = pl.DataFrame(
        {"department": ["Lima", "Cusco"] * 2, "year": [2021, 2021, 2022, 2022], "women": [10] * 4}
    )

    artifacts = export.build_artifacts(df, women)

    cubes = {k: v for k, v in artifacts.items() if k.startswith("cube_") and k != "cube_forms"}
    assert len(cubes) == 1 + len(export.BREAKDOWNS)
    assert "month" not in artifacts["cube_age_group"]["dimensions"]
    assert "month" not in artifacts["cube_forms"]["dimensions"]
    assert all(sum(r[-1] for r in c["rows"]) == 3 for c in cubes.values())
    assert artifacts["population"]["rows"][0] == {"department": "Cusco", "year": 2021, "women": 10}
    assert artifacts["manifest"]["total_cases"] == 3
    assert artifacts["manifest"]["months_by_year"] == {"2021": [1], "2022": [2]}
