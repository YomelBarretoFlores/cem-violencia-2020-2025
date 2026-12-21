import { UNKNOWN } from "../data/constants";
import type { Cube, DepartmentRates, Population } from "../data/schemas";
import { aggregateBy, filterRows, selectionFilters } from "./cube";
import { jenksBreaks, roundBreaks } from "./jenks";
import { ratePer100k, selectionRate, womenFor } from "./rates";
import type { Selection } from "./selection";

export const MAP_CLASSES = 5;

export type DepartmentRateRow = { department: string; cases: number; women: number; rate: number };

export function completeYears(monthsByYear: Record<string, readonly number[]>): number[] {
  return Object.entries(monthsByYear)
    .filter(([, months]) => new Set(months).size === 12)
    .map(([year]) => Number(year))
    .sort((a, b) => a - b);
}

export const mapYear = (selection: Selection, years: readonly number[]): number =>
  selection.year ?? Math.max(...years);

// The map ignores the department filter (it draws all of them) and the selection's year (the caller picks it).
export function departmentRates(
  cubeBase: Cube,
  population: Population,
  selection: Selection,
  year: number,
): DepartmentRateRow[] {
  const rows = filterRows(cubeBase, { ...selectionFilters(selection, { ignore: ["year", "department"] }), year });
  return aggregateBy(cubeBase, rows, "department")
    .filter((d) => d.value !== UNKNOWN)
    .map(({ value, cases }) => {
      const department = String(value);
      const women = womenFor(population, year, department);
      return { department, cases, women, rate: ratePer100k(cases, women) };
    });
}

// One scale over every complete year keeps maps of different years comparable.
export function mapBreaks(
  cubeBase: Cube,
  population: Population,
  selection: Selection,
  years: readonly number[],
): number[] {
  const rates = years.flatMap((year) => departmentRates(cubeBase, population, selection, year).map((r) => r.rate));
  return roundBreaks(jenksBreaks(rates, MAP_CLASSES));
}

export type DepartmentProfile = DepartmentRateRow & {
  year: number;
  nationalRate: number | null;
  ratio: number | null;
  rank: number;
  total: number;
  interval: { low: number; high: number } | null;
};

export function departmentProfile(
  cubeBase: Cube,
  population: Population,
  selection: Selection,
  year: number,
  department: string,
  published: DepartmentRates | null,
): DepartmentProfile {
  const rows = departmentRates(cubeBase, population, selection, year);
  const own = rows.find((r) => r.department === department);
  if (!own) throw new Error(`Unknown department "${department}"`);
  const national = selectionRate(cubeBase, population, { ...selection, year, department: null });
  const nationalRate = national?.rate ?? null;
  const unfiltered = selection.violenceType === null && selection.risk === null;
  const match = unfiltered ? published?.rows.find((r) => r.department === department && r.year === year) : undefined;
  return {
    ...own,
    year,
    nationalRate,
    ratio: nationalRate ? own.rate / nationalRate : null,
    rank: 1 + rows.filter((r) => r.rate > own.rate).length,
    total: rows.length,
    interval: match ? { low: match.ci_low, high: match.ci_high } : null,
  };
}
