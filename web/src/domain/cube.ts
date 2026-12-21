import type { Cube } from "../data/schemas";
import type { Selection } from "./selection";

export type Filters = Partial<Record<string, string | number | null>>;
export type Aggregated = { value: string | number; cases: number };

type Index = { position: Map<string, number>; codes: Map<string, Map<string | number, number>> };
// Cubes reach ~40k rows and filters run on every selection change: build lookups once per cube.
const indexes = new WeakMap<Cube, Index>();

function indexOf(cube: Cube): Index {
  let index = indexes.get(cube);
  if (!index) {
    index = {
      position: new Map(cube.dimensions.map((d, i) => [d, i])),
      codes: new Map(
        cube.dimensions.map((d) => [d, new Map((cube.values[d] ?? []).map((v, code) => [v, code]))]),
      ),
    };
    indexes.set(cube, index);
  }
  return index;
}

export const dimensionPosition = (cube: Cube, dimension: string) => {
  const position = indexOf(cube).position.get(dimension);
  if (position === undefined) throw new Error(`Unknown dimension "${dimension}"`);
  return position;
};

export function filterRows(cube: Cube, filters: Filters): number[][] {
  const index = indexOf(cube);
  const tests: [number, number][] = [];
  for (const [dimension, value] of Object.entries(filters)) {
    if (value === null || value === undefined) continue;
    const position = dimensionPosition(cube, dimension);
    const code = index.codes.get(dimension)?.get(value);
    if (code === undefined) return [];
    tests.push([position, code]);
  }
  return cube.rows.filter((row) => tests.every(([position, code]) => row[position] === code));
}

export const sumCases = (rows: readonly (readonly number[])[]) =>
  rows.reduce((total, row) => total + (row.at(-1) ?? 0), 0);

export function aggregateBy(cube: Cube, rows: readonly (readonly number[])[], dimension: string): Aggregated[] {
  const position = dimensionPosition(cube, dimension);
  const totals = new Array<number>((cube.values[dimension] ?? []).length).fill(0);
  for (const row of rows) {
    const code = row[position];
    if (code !== undefined) totals[code] = (totals[code] ?? 0) + (row.at(-1) ?? 0);
  }
  return (cube.values[dimension] ?? []).map((value, code) => ({ value, cases: totals[code] ?? 0 }));
}

export function selectionFilters(selection: Selection, options: { ignore?: (keyof Selection)[] } = {}): Filters {
  const ignore = new Set(options.ignore);
  const filters: Filters = {};
  if (!ignore.has("year")) filters.year = selection.year;
  if (!ignore.has("department")) filters.department = selection.department;
  if (!ignore.has("violenceType")) filters.violence_type = selection.violenceType;
  if (!ignore.has("risk")) filters.risk_level = selection.risk;
  return filters;
}
