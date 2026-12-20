from datetime import datetime
from pathlib import Path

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
