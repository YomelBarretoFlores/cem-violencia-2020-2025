from datetime import datetime
from pathlib import Path

import numpy as np
import polars as pl
import pytest
from openpyxl import Workbook

from cem.schema import SOURCE_COLUMNS

BASE_ROW = {
    "Año": 2020,
    "Mes": "Enero",
    "Número de mes": 1,
    "Departamento": "Apurímac",
    "Referencia geográfica": "Residencia de la persona atendida",
    "Clase de registro": "Registro de atención",
    "Fecha de ingreso": datetime(2020, 1, 8),
    "Tipo de violencia": "Física",
    "Modalidad de violencia": "No recogida en esta versión",
    "Formas de agresión registradas": "Física - Puñetazos; Psicológica - Gritos e insultos",
    "Nivel de riesgo": "Moderado",
    "Edad": 22,
    "Grupo de edad": "18 a 59 años",
    "Vínculo con la persona agresora": "Vínculo Relacional de Pareja",
    "Vínculo específico": "Conviviente",
    "Condición de atención": "Nuevo",
    "Denuncia previa": "Sí",
    "Medidas de protección previas": "No",
    "Tentativa de feminicidio": "No",
    "Discapacidad": "Sin información",
    "Trabajo remunerado": "No",
    "Nivel educativo": "Secundaria Completa",
    "Cantidad de casos": 1,
    "Modalidad adicional registrada": None,
    "Sexo de la persona atendida": "Mujer",
}


def make_rows(*overrides: dict) -> list[dict]:
    return [{**BASE_ROW, **o} for o in overrides]


@pytest.fixture
def source_frame() -> pl.DataFrame:
    """Frame shaped like fastexcel output: numeric columns arrive as Float64."""
    rows = make_rows({}, {"Edad": 45, "Nivel de riesgo": "Leve"}, {"Año": 2021, "Edad": 0})
    df = pl.DataFrame(rows)
    floats = ["Año", "Número de mes", "Edad", "Cantidad de casos"]
    return df.with_columns(pl.col(floats).cast(pl.Float64)).select(SOURCE_COLUMNS)


@pytest.fixture
def excel_file(tmp_path: Path) -> Path:
    wb = Workbook()
    ws = wb.active
    ws.title = "Base de violencia"
    ws.append(SOURCE_COLUMNS)
    for row in make_rows({}, {"Edad": 61, "Grupo de edad": "60 años a más"}):
        ws.append([row[c] for c in SOURCE_COLUMNS])
    path = tmp_path / "source.xlsx"
    wb.save(path)
    return path


@pytest.fixture
def clean_like_frame() -> pl.DataFrame:
    """Synthetic cleaned records with a planted age/risk association."""
    rng = np.random.default_rng(7)
    n = 1200
    risk = rng.choice(["Leve", "Moderado", "Severo"], n, p=[0.2, 0.5, 0.3])
    age = np.where(risk == "Severo", rng.integers(40, 80, n), rng.integers(0, 40, n))
    years = rng.choice([2020, 2021, 2022], n)
    months = np.where(years == 2020, rng.choice([1, 2, 7], n), rng.integers(1, 13, n))

    def pick(values, p=None):
        return rng.choice(values, n, p=p).tolist()

    return pl.DataFrame(
        {
            "year": years,
            "month": months,
            "department": pick(["Lima", "Cusco", "Puno"]),
            "violence_type": pick(["Física", "Psicológica", "Sexual"]),
            "risk_level": risk.tolist(),
            "age": age,
            "age_group": np.where(age < 18, "0 a 17 años", "18 a 59 años").tolist(),
            "aggressor_bond": pick(["Vínculo relacional de pareja", "Vínculo relacional familiar"]),
            "attention_status": pick(["Nuevo", "Reingreso"], p=[0.7, 0.3]),
            "prior_complaint": pick(["Sí", "No"]),
            "prior_protection": pick(["Sí", "No", "No aplica"]),
            "disability": pick(["No", "Sí", "No recogida en esta versión"], p=[0.6, 0.1, 0.3]),
            "paid_work": pick(["Sí", "No"]),
            "education_level": pick(
                ["Primaria completa", "Secundaria completa", "Básica especial"]
            ),
            "cases": [1] * n,
        }
    ).with_columns(pl.col("age").cast(pl.Int16))
