const COLUMN_LABELS: Record<string, string> = {
  year: "Año",
  month: "Mes",
  month_name: "Nombre del mes",
  department: "Departamento",
  geo_reference: "Referencia geográfica",
  record_class: "Clase de registro",
  intake_date: "Fecha de ingreso",
  violence_type: "Tipo de violencia",
  violence_modality: "Modalidad de violencia",
  aggression_forms: "Formas de agresión",
  risk_level: "Nivel de riesgo",
  age: "Edad",
  age_group: "Grupo de edad",
  aggressor_bond: "Vínculo con el agresor",
  aggressor_bond_detail: "Vínculo con el agresor (detalle)",
  attention_status: "Condición de atención",
  prior_complaint: "Denuncia previa",
  prior_protection: "Medida de protección previa",
  femicide_attempt: "Tentativa de feminicidio",
  disability: "Discapacidad",
  paid_work: "Trabajo remunerado",
  education_level: "Nivel educativo",
  cases: "Casos",
  additional_modality: "Modalidad adicional",
  sex: "Sexo",
};

// Throws instead of falling back so a new pipeline column cannot reach the site unlabelled.
export function labelOf(column: string): string {
  const label = COLUMN_LABELS[column];
  if (!label) throw new Error(`No Spanish label for column "${column}"`);
  return label;
}
