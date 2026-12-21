import { UNKNOWN } from "../data/constants";
import type { Cube, Population } from "../data/schemas";
import { commonMonths, type MonthsByYear } from "./calendar";
import { aggregateBy, filterRows, selectionFilters } from "./cube";
import { ratePer100k, womenFor } from "./rates";
import type { Selection } from "./selection";

export type RateLevel = "alta" | "media" | "baja" | "pocos";

/** Below this many cases a rate is too unstable to color as a level. */
export const LOW_CASES = 20;
/** Distance from the national rate that counts as clearly high or low. */
export const LEVEL_GAP = 0.2;
const Z95 = 1.959964;

// Byar's approximation to the exact Poisson 95% interval for a count; within 0.1% of exact above ~20 cases.
export function poissonInterval(cases: number) {
  const low = cases === 0 ? 0 : cases * (1 - 1 / (9 * cases) - Z95 / (3 * Math.sqrt(cases))) ** 3;
  const next = cases + 1;
  const high = next * (1 - 1 / (9 * next) + Z95 / (3 * Math.sqrt(next))) ** 3;
  return { low, high };
}

// High or low needs both a clear gap with the national rate and an interval that does not reach it.
export function rateLevel({ cases, women }: { cases: number; women: number }, nationalRate: number): RateLevel {
  if (cases < LOW_CASES) return "pocos";
  const rate = ratePer100k(cases, women);
  const interval = poissonInterval(cases);
  const low = ratePer100k(interval.low, women);
  const high = ratePer100k(interval.high, women);
  if (rate >= nationalRate * (1 + LEVEL_GAP) && low > nationalRate) return "alta";
  if (rate <= nationalRate * (1 - LEVEL_GAP) && high < nationalRate) return "baja";
  return "media";
}

function casesByDepartment(cube: Cube, selection: Selection, year: number, months: readonly number[]) {
  const filters = selectionFilters(selection, { ignore: ["year", "department"] });
  const totals = new Map<string, number>();
  for (const month of months) {
    for (const { value, cases } of aggregateBy(cube, filterRows(cube, { ...filters, year, month }), "department")) {
      if (value === UNKNOWN) continue;
      totals.set(String(value), (totals.get(String(value)) ?? 0) + cases);
    }
  }
  return totals;
}

// Change of each department's rate between two years, counted on the months both years have.
export function departmentChanges(
  cube: Cube,
  population: Population,
  selection: Selection,
  earlier: number,
  later: number,
  monthsByYear: MonthsByYear,
) {
  const months = commonMonths(monthsByYear, [earlier, later]);
  const before = casesByDepartment(cube, selection, earlier, months);
  const after = casesByDepartment(cube, selection, later, months);
  const changes: Record<string, number | null> = {};
  for (const department of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(department) ?? 0;
    const b = after.get(department) ?? 0;
    const rateA = ratePer100k(a, womenFor(population, earlier, department));
    const rateB = ratePer100k(b, womenFor(population, later, department));
    changes[department] = a === 0 || rateA === 0 ? null : rateB / rateA - 1;
  }
  return { months, changes };
}
