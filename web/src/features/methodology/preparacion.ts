import { NOT_COLLECTED, UNKNOWN } from "@/data/constants";
import type { MethodologyCleaning, MethodologyModels, MethodologyQuality } from "@/data/schemas";
import { labelOf } from "./labels";

const DROPPED_REASONS: Record<string, string> = {
  geo_reference: "Constante en toda la base: no distingue casos.",
  record_class: "Constante: toda fila es un registro de atención.",
  sex: "Constante: la base solo contiene mujeres, por lo que no explica nada.",
  additional_modality: "Vacía salvo en un puñado de filas: no aporta información.",
  month_name: "Redundante: el número de mes ya está en la base.",
};

const RECODING_RULES: Record<string, string> = {
  aggressor_bond: "Se unifican las variantes de mayúsculas a la grafía más frecuente; no cambia ningún valor de fondo.",
  education_level: "Se unifican las variantes de mayúsculas a la grafía más frecuente; no cambia ningún valor de fondo.",
  prior_protection: `«${UNKNOWN}» pasa a «No aplica» cuando no hubo denuncia previa: sin denuncia no puede haber medida de protección.`,
  disability: `En los meses en que nadie respondió (la ficha aún no lo recogía), «${UNKNOWN}» pasa a «${NOT_COLLECTED}».`,
};

function documented(map: Record<string, string>, column: string, what: string) {
  const text = map[column];
  if (!text) throw new Error(`Undocumented ${what} for column "${column}": add it to the methodology pages`);
  return text;
}

export const droppedColumnRows = (cleaning: MethodologyCleaning) =>
  cleaning.dropped_columns.map((column) => ({
    column,
    label: labelOf(column),
    reason: documented(DROPPED_REASONS, column, "dropped column"),
  }));

export const recodingRows = (cleaning: MethodologyCleaning) =>
  Object.entries(cleaning.changed_values).map(([column, rows]) => ({
    column,
    label: labelOf(column),
    rule: documented(RECODING_RULES, column, "recoding"),
    rows,
    share: rows / cleaning.rows_after,
  }));

export function categoryCountRows(quality: MethodologyQuality, cleaning: MethodologyCleaning) {
  return Object.entries(cleaning.categories)
    .map(([column, after]) => ({
      column,
      label: labelOf(column),
      before: quality.categories[column]?.length ?? after.length,
      after: after.length,
    }))
    .filter((r) => r.before !== r.after);
}

export function sentinelSpan(quality: MethodologyQuality, column: string, sentinel: string) {
  const entries = quality.sentinels_by_year.filter((s) => s.column === column && s.sentinel === sentinel);
  if (entries.length === 0) return null;
  const years = entries.map((s) => s.year);
  return {
    firstYear: Math.min(...years),
    lastYear: Math.max(...years),
    cases: entries.reduce((total, s) => total + s.count, 0),
  };
}

export const notCollectedSpan = (quality: MethodologyQuality, column: string) =>
  sentinelSpan(quality, column, NOT_COLLECTED);

export function unknownPolicy(quality: MethodologyQuality, models: MethodologyModels) {
  const department = quality.categories.department?.find((c) => c.value === UNKNOWN)?.count ?? 0;
  return {
    unknownDepartment: department,
    modelRows: models.missing_data.rows,
    modelRowsWithSentinel: models.missing_data.rows_with_any_sentinel,
    modelShare: models.missing_data.share_rows_with_any_sentinel,
  };
}
