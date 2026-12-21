import type { Cube, DepartmentRates, Population } from "../data/schemas";
import { formatInteger, formatMonthRange, formatPercent, formatRate } from "../lib/format";
import type { MonthsByYear } from "./calendar";
import { compareYears, type YearComparison } from "./compare";
import { aggregateBy, filterRows, selectionFilters } from "./cube";
import { selectionRate } from "./rates";
import type { Selection } from "./selection";

const MONTHS_IN_YEAR = 12;
const ALMOST_EQUAL = 0.01;
const NATIONAL = "Nacional";

export type YearComparisonDetail = YearComparison & {
  casesDelta: number;
  monthly: { month: number; earlier: number; later: number }[];
  byType: { type: string; earlier: number; later: number; change: number | null }[];
  partial: number[];
};

export function compareYearsDetailed(
  cubeBase: Cube,
  selection: Selection,
  yearA: number,
  yearB: number,
  monthsByYear: MonthsByYear,
): YearComparisonDetail {
  const base = compareYears(cubeBase, selection, yearA, yearB, monthsByYear);
  const filters = selectionFilters(selection, { ignore: ["year"] });
  const common = new Set(base.months);
  // Rows are restricted to the shared months so no figure can leak a month only one year has.
  const rowsOf = (year: number) => {
    const monthPosition = cubeBase.dimensions.indexOf("month");
    const codes = cubeBase.values.month ?? [];
    return filterRows(cubeBase, { ...filters, year }).filter((row) =>
      common.has(Number(codes[row[monthPosition] ?? -1])),
    );
  };
  const rowsA = rowsOf(yearA);
  const rowsB = rowsOf(yearB);
  const totals = (rows: number[][], dimension: string) =>
    new Map(aggregateBy(cubeBase, rows, dimension).map((entry) => [entry.value, entry.cases]));

  const monthsA = totals(rowsA, "month");
  const monthsB = totals(rowsB, "month");
  const typesA = totals(rowsA, "violence_type");
  const typesB = totals(rowsB, "violence_type");

  return {
    ...base,
    casesDelta: base.later.cases - base.earlier.cases,
    monthly: base.months.map((month) => ({ month, earlier: monthsA.get(month) ?? 0, later: monthsB.get(month) ?? 0 })),
    byType: (cubeBase.values.violence_type ?? [])
      .map((type) => {
        const earlier = typesA.get(type) ?? 0;
        const later = typesB.get(type) ?? 0;
        return { type: String(type), earlier, later, change: earlier === 0 ? null : later / earlier - 1 };
      })
      .filter((t) => t.earlier + t.later > 0),
    partial: [yearA, yearB].filter((year) => (monthsByYear[String(year)]?.length ?? 0) < MONTHS_IN_YEAR),
  };
}

export type RateFilters = { violenceType: string | null; risk: Selection["risk"] };
export type RatePoint = { year: number; cases: number; women: number; rate: number };
export type RateSeries = { department: string | null; label: string; points: RatePoint[] };

const asSelection = (year: number, department: string | null, filters: RateFilters): Selection => ({
  year,
  department,
  violenceType: filters.violenceType,
  risk: filters.risk,
});

function ratePoint(cubeBase: Cube, population: Population, selection: Selection): RatePoint {
  const result = selectionRate(cubeBase, population, selection);
  if (!result || selection.year === null) throw new Error("A year is required for a rate");
  return { year: selection.year, cases: result.cases, women: result.women, rate: result.rate };
}

// Years with fewer than 12 months would understate the yearly rate, so they never enter the series.
export function departmentRateSeries(
  cubeBase: Cube,
  population: Population,
  departments: string[],
  years: number[],
  filters: RateFilters,
  monthsByYear: MonthsByYear,
): { years: number[]; series: RateSeries[] } {
  const complete = [...years]
    .filter((year) => (monthsByYear[String(year)]?.length ?? 0) >= MONTHS_IN_YEAR)
    .sort((a, b) => a - b);
  const targets: (string | null)[] = [...departments, null];
  return {
    years: complete,
    series: targets.map((department) => ({
      department,
      label: department ?? NATIONAL,
      points: complete.map((year) => ratePoint(cubeBase, population, asSelection(year, department, filters))),
    })),
  };
}

export type DepartmentYearRate = RatePoint & {
  department: string | null;
  label: string;
  ci: { low: number; high: number } | null;
};

export function departmentsInYear(
  cubeBase: Cube,
  population: Population,
  published: DepartmentRates,
  departments: string[],
  year: number,
  filters: RateFilters,
): { rows: DepartmentYearRate[]; national: DepartmentYearRate } {
  const unfiltered = filters.violenceType === null && filters.risk === null;
  const build = (department: string | null): DepartmentYearRate => {
    const point = ratePoint(cubeBase, population, asSelection(year, department, filters));
    // Intervals are published for the unfiltered rate only; never invent one for a subset.
    const row =
      unfiltered && department !== null
        ? published.rows.find((r) => r.department === department && r.year === year)
        : undefined;
    return {
      ...point,
      department,
      label: department ?? NATIONAL,
      ci: row ? { low: row.ci_low, high: row.ci_high } : null,
    };
  };
  return { rows: departments.map(build), national: build(null) };
}

const signedInteger = (value: number) =>
  value === 0 ? "0" : `${value > 0 ? "+" : "\u2212"}${formatInteger(Math.abs(value))}`;

// Neutral wording: records of cases attended, never a verdict on safety.
export function comparisonSentences(detail: YearComparisonDetail): string[] {
  const { earlier, later, change, casesDelta } = detail;
  const prefix = `En ${formatMonthRange(detail.months)}, `;
  const sentences: string[] = [];
  if (change === null) {
    sentences.push(
      `${prefix}${earlier.year} no registró casos y ${later.year} registró ${formatInteger(later.cases)}.`,
    );
  } else if (Math.abs(change) < ALMOST_EQUAL) {
    sentences.push(
      `${prefix}${later.year} registró casi la misma cantidad de casos que ${earlier.year} (${signedInteger(casesDelta)}).`,
    );
  } else {
    const direction = change > 0 ? "más" : "menos";
    sentences.push(
      `${prefix}${later.year} registró ${formatPercent(Math.abs(change), 1)} ${direction} casos que ${earlier.year} (${signedInteger(casesDelta)}).`,
    );
  }
  const largest = [...detail.byType].sort(
    (a, b) => Math.abs(b.later - b.earlier) - Math.abs(a.later - a.earlier),
  )[0];
  if (detail.byType.length > 1 && largest && largest.later !== largest.earlier) {
    sentences.push(
      `La mayor diferencia está en la violencia ${largest.type.toLocaleLowerCase("es-PE")} (${signedInteger(largest.later - largest.earlier)} casos).`,
    );
  }
  return sentences;
}

export function departmentComparisonSentences(
  series: RateSeries[],
  inYear: { rows: DepartmentYearRate[]; national: DepartmentYearRate },
  year: number,
): string[] {
  const sentences: string[] = [];
  for (const row of inYear.rows) {
    sentences.push(
      `En ${year}, ${row.label} tuvo ${formatRate(row.rate)} casos registrados por cada 100,000 mujeres; a nivel nacional fueron ${formatRate(inYear.national.rate)}.`,
    );
  }
  const ranked = [...inYear.rows].sort((a, b) => b.rate - a.rate);
  const [top, second] = ranked;
  if (top && second && top.ci && second.ci) {
    sentences.push(
      second.ci.high >= top.ci.low
        ? `Los intervalos de confianza de ${top.label} y ${second.label} se superponen: la diferencia entre ambos puede deberse al azar.`
        : `Los intervalos de confianza de ${top.label} y ${second.label} no se superponen.`,
    );
  }
  for (const s of series.filter((x) => x.department !== null)) {
    const first = s.points[0];
    const last = s.points.at(-1);
    if (first && last && first.year !== last.year) {
      sentences.push(
        `La tasa de ${s.label} pasó de ${formatRate(first.rate)} en ${first.year} a ${formatRate(last.rate)} en ${last.year}.`,
      );
    }
  }
  return sentences;
}
