import type { Cube } from "@/data/schemas";
import { aggregateBy, filterRows, selectionFilters, sumCases } from "./cube";
import type { Selection } from "./selection";

// A type alias (not an interface) so rows fit Record<string, unknown> table props.
export type DistributionRow = { label: string; cases: number; share: number };

// `total` overrides the denominator when one case can count in several values (aggression forms).
export function distribution(cube: Cube, selection: Selection, dimension: string, total?: number): DistributionRow[] {
  const rows = filterRows(cube, selectionFilters(selection));
  const denominator = total ?? sumCases(rows);
  return aggregateBy(cube, rows, dimension)
    .filter((entry) => entry.cases > 0)
    .map((entry) => ({ label: String(entry.value), cases: entry.cases, share: denominator ? entry.cases / denominator : 0 }))
    .sort((a, b) => b.cases - a.cases);
}
