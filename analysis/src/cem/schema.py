import polars as pl

COLUMN_MAP: dict[str, str] = {
    "Año": "year",
    "Mes": "month_name",
    "Número de mes": "month",
    "Departamento": "department",
    "Referencia geográfica": "geo_reference",
    "Clase de registro": "record_class",
    "Fecha de ingreso": "intake_date",
    "Tipo de violencia": "violence_type",
    "Modalidad de violencia": "violence_modality",
    "Formas de agresión registradas": "aggression_forms",
    "Nivel de riesgo": "risk_level",
    "Edad": "age",
    "Grupo de edad": "age_group",
    "Vínculo con la persona agresora": "aggressor_bond",
    "Vínculo específico": "aggressor_bond_detail",
    "Condición de atención": "attention_status",
    "Denuncia previa": "prior_complaint",
    "Medidas de protección previas": "prior_protection",
    "Tentativa de feminicidio": "femicide_attempt",
    "Discapacidad": "disability",
    "Trabajo remunerado": "paid_work",
    "Nivel educativo": "education_level",
    "Cantidad de casos": "cases",
    "Modalidad adicional registrada": "additional_modality",
    "Sexo de la persona atendida": "sex",
}

SOURCE_COLUMNS: list[str] = list(COLUMN_MAP)

INTEGER_TYPES: dict[str, pl.DataType] = {
    "year": pl.Int16(),
    "month": pl.Int8(),
    "age": pl.Int16(),
    "cases": pl.Int32(),
}

UNKNOWN = "Sin información"
NOT_COLLECTED = "No recogida en esta versión"
SENTINELS: tuple[str, ...] = (UNKNOWN, NOT_COLLECTED)
NOT_APPLICABLE = "No aplica"
NO_FORM = "Sin forma marcada"

RISK_ORDER = ["Leve", "Moderado", "Severo"]
EDUCATION_ORDER = [
    "Sin nivel",
    "Inicial",
    "Primaria incompleta",
    "Primaria completa",
    "Secundaria incompleta",
    "Secundaria completa",
    "Superior técnico incompleto",
    "Superior técnico completo",
    "Superior universitario incompleto",
    "Superior universitario completo",
    "Maestría / Doctorado",
]
