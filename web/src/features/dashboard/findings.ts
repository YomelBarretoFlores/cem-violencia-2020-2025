import { UNKNOWN } from "@/data/constants";
import {
  aggregateBy,
  dimensionPosition,
  filterRows,
  selectionFilters,
  sumCases,
  topValue,
  type DistributionRow,
  type Selection,
  type YearComparison,
} from "@/domain";
import type { MonthlyPoint } from "@/domain/trend";
import { formatMonthRange, formatPercent, formatRate } from "@/lib/format";
import type { DashboardData } from "./viewModel";

const LOCALE = "es-PE";
const lower = (text: string) => text.toLocaleLowerCase(LOCALE);
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1);
const monthLong = new Intl.DateTimeFormat(LOCALE, { month: "long", timeZone: "UTC" });
const monthName = (month: number) => lower(monthLong.format(new Date(Date.UTC(2024, month - 1, 1))));

// "Casi 7 de cada 10" reads faster than "68%" and never claims more precision than the data has.
export function casesShare(share: number): string {
  if (share >= 0.995) return "todos los casos";
  if (share >= 0.95) return "casi todos los casos";
  if (share < 0.1) return `el ${formatPercent(share)} de los casos`;
  const tenths = Math.round(share * 10);
  const diff = share - tenths / 10;
  const qualifier = Math.abs(diff) <= 0.015 ? "" : diff < 0 ? "casi " : "más de ";
  return tenths === 5 ? `${qualifier}la mitad de los casos` : `${qualifier}${tenths} de cada 10 casos`;
}

// "Sin información" is a real category, but never the headline.
const topKnown = (rows: readonly DistributionRow[]) => rows.find((row) => row.label !== UNKNOWN) ?? null;

export function ageFinding(rows: readonly DistributionRow[]): string | null {
  const top = topKnown(rows);
  return top && `${capitalize(casesShare(top.share))} son de mujeres de ${top.label}`;
}

export function bondFinding(rows: readonly DistributionRow[]): string | null {
  const top = topKnown(rows);
  return top && `El vínculo más frecuente con la persona agresora es «${lower(top.label)}»: ${casesShare(top.share)}`;
}

export function formsFinding(rows: readonly DistributionRow[]): string | null {
  const top = topKnown(rows);
  return top && `La forma más registrada es «${top.label}», presente en ${casesShare(top.share)}`;
}

export function typeRiskFinding(
  types: readonly { label: string; values: Record<"Leve" | "Moderado" | "Severo", number> }[],
): string | null {
  const withCases = types
    .map((t) => ({ label: t.label, total: t.values.Leve + t.values.Moderado + t.values.Severo, severe: t.values.Severo }))
    .filter((t) => t.total > 0);
  const [best] = [...withCases].sort((a, b) => b.severe / b.total - a.severe / a.total);
  if (!best || best.severe === 0) return null;
  const clause = withCases.length > 1 ? ", la proporción más alta entre los tipos" : "";
  return `En la violencia ${lower(best.label)}, ${casesShare(best.severe / best.total)} son de riesgo severo${clause}`;
}

export function trendFinding(trend: readonly MonthlyPoint[], year: number | null): string | null {
  const pool = year === null ? trend : trend.filter((p) => p.year === year);
  const peak = pool.reduce<MonthlyPoint | null>((best, p) => ((p.cases ?? -1) > (best?.cases ?? -1) ? p : best), null);
  if (!peak || !((peak.cases ?? 0) > 0)) return null;
  if (year !== null) return `En ${year}, el mes con más casos fue ${monthName(peak.month)}`;
  const years = pool.filter((p) => p.cases !== null).map((p) => p.year);
  return `Entre ${Math.min(...years)} y ${Math.max(...years)}, el mes con más casos fue ${monthName(peak.month)} de ${peak.year}`;
}

export function mapFinding(
  rows: readonly { department: string; rate: number }[],
  year: number,
  selected: string | null,
): string | null {
  const ranked = [...rows].sort((a, b) => b.rate - a.rate);
  const [top] = ranked;
  if (!top) return null;
  const position = selected === null ? -1 : ranked.findIndex((r) => r.department === selected);
  if (position >= 0) return `${selected} ocupa el puesto ${position + 1} de ${ranked.length} en la tasa de ${year}`;
  return `${top.department} tiene la tasa más alta de ${year}: ${formatRate(top.rate)} casos por 100,000 mujeres`;
}

// Same months in both years (rule 4); the risk filter is ignored like in the KPI.
function severeShareOn(cube: DashboardData["cubeBase"], selection: Selection, year: number, months: readonly number[]) {
  const monthAt = dimensionPosition(cube, "month");
  const monthValues = cube.values.month ?? [];
  const rows = filterRows(cube, selectionFilters({ ...selection, year }, { ignore: ["risk"] })).filter((row) =>
    months.includes(Number(monthValues[row[monthAt] ?? -1])),
  );
  const total = sumCases(rows);
  if (total === 0) return null;
  return (aggregateBy(cube, rows, "risk_level").find((r) => r.value === "Severo")?.cases ?? 0) / total;
}

// Facts the KPI strip does not already show.
export function buildHighlights(
  { cubeBase }: DashboardData,
  selection: Selection,
  comparison: YearComparison | null,
): string[] {
  const rows = filterRows(cubeBase, selectionFilters(selection));
  const cases = sumCases(rows);
  if (cases === 0) return ["No hay casos registrados con esta selección."];
  const sentences: string[] = [];

  if (!selection.department) {
    const top = topValue(aggregateBy(cubeBase, rows, "department").filter((d) => d.value !== UNKNOWN));
    if (top && top.cases > 0) sentences.push(`${top.value} concentra ${casesShare(top.cases / cases)} de la selección.`);
  }
  if (!selection.violenceType) {
    const top = topValue(aggregateBy(cubeBase, rows, "violence_type"));
    if (top && top.cases > 0)
      sentences.push(`La violencia ${lower(String(top.value))} es la más frecuente: ${casesShare(top.cases / cases)}.`);
  }
  if (comparison && comparison.change !== null) {
    const { earlier, later, months } = comparison;
    const before = severeShareOn(cubeBase, selection, earlier.year, months);
    const after = severeShareOn(cubeBase, selection, later.year, months);
    if (before !== null && after !== null) {
      const [a, b] = [formatPercent(before), formatPercent(after)];
      const same = `(mismos meses: ${formatMonthRange(months)})`;
      sentences.push(
        a === b
          ? `El peso del riesgo severo se mantuvo en ${b} frente a ${earlier.year} ${same}.`
          : `Los casos con riesgo severo ${after > before ? "subieron" : "bajaron"} de ${a} en ${earlier.year} a ${b} en ${later.year} ${same}.`,
      );
    }
  }
  return sentences.length > 0 ? sentences : ["Quita un filtro para ver más comparaciones."];
}
