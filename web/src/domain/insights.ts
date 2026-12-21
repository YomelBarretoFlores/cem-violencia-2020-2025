import { formatChange, formatInteger, formatMonthRange, formatPercent, formatRate } from "../lib/format";
import type { YearComparison } from "./compare";

export type InsightInput = {
  // Phrase that follows "casos", e.g. "en Cusco en 2025".
  scopeLabel: string;
  cases: number;
  comparison: YearComparison | null;
  severeShare: number | null;
  topViolenceType: { value: string; share: number } | null;
  rate: { rate: number; nationalRate?: number } | null;
};

const ALMOST_EQUAL = 0.01;

function comparisonSentence({ months, earlier, later, change }: YearComparison) {
  if (change === null) return null;
  const prefix = `En los mismos meses (${formatMonthRange(months)}), los casos de ${later.year}`;
  if (Math.abs(change) < ALMOST_EQUAL) return `${prefix} se mantuvieron casi iguales a los de ${earlier.year}.`;
  const verb = change > 0 ? "aumentaron" : "disminuyeron";
  return `${prefix} ${verb} ${formatChange(Math.abs(change)).replace(/^\+/, "")} respecto de ${earlier.year}.`;
}

// Service records, not prevalence: every sentence speaks of cases attended.
export function buildInsights(input: InsightInput): string[] {
  const { cases } = input;
  if (cases === 0) return [`No hay casos registrados ${input.scopeLabel}.`];
  const sentences: (string | null)[] = [
    cases === 1
      ? `Se atendió 1 caso ${input.scopeLabel}.`
      : `Se atendieron ${formatInteger(cases)} casos ${input.scopeLabel}.`,
    input.comparison ? comparisonSentence(input.comparison) : null,
    input.rate
      ? `Esto equivale a ${formatRate(input.rate.rate)} casos por cada 100,000 mujeres` +
        (input.rate.nationalRate === undefined ? "." : `, frente a ${formatRate(input.rate.nationalRate)} a nivel nacional.`)
      : null,
    input.severeShare === null ? null : `El ${formatPercent(input.severeShare)} de los casos fue evaluado con riesgo severo.`,
    input.topViolenceType
      ? `La violencia ${input.topViolenceType.value.toLocaleLowerCase("es-PE")} fue la más frecuente (${formatPercent(input.topViolenceType.share)} de los casos).`
      : null,
  ];
  return sentences.filter((s): s is string => s !== null).slice(0, 4);
}
