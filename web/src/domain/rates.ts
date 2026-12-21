import { UNKNOWN } from "../data/constants";
import type { Cube, Population } from "../data/schemas";
import { aggregateBy, filterRows, selectionFilters } from "./cube";
import type { Selection } from "./selection";

export function ratePer100k(cases: number, women: number) {
  if (women <= 0) throw new Error("Women population must be positive");
  return (cases / women) * 100_000;
}

export function womenFor(population: Population, year: number, department: string | null) {
  const rows = population.rows.filter((r) => r.year === year && (department === null || r.department === department));
  if (rows.length === 0) throw new Error(`No population for ${department ?? "all departments"} in ${year}`);
  return rows.reduce((total, r) => total + r.women, 0);
}

// Cases with unknown department are left out so the national figure matches department_rates.json.
export function selectionRate(cubeBase: Cube, population: Population, selection: Selection) {
  if (selection.year === null) return null;
  const rows = filterRows(cubeBase, selectionFilters(selection));
  const cases = aggregateBy(cubeBase, rows, "department")
    .filter((d) => d.value !== UNKNOWN)
    .reduce((total, d) => total + d.cases, 0);
  const women = womenFor(population, selection.year, selection.department);
  return { cases, women, rate: ratePer100k(cases, women) };
}
