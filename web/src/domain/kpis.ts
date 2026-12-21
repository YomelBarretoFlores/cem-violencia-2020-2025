import type { Cube } from "../data/schemas";
import { aggregateBy, filterRows, selectionFilters, sumCases, type Aggregated } from "./cube";
import type { Selection } from "./selection";

// The risk filter is ignored on purpose: the card shows how severe the selected scope is.
export function severeShare(cubeBase: Cube, selection: Selection): number | null {
  const rows = filterRows(cubeBase, selectionFilters(selection, { ignore: ["risk"] }));
  const total = sumCases(rows);
  if (total === 0) return null;
  const severe = aggregateBy(cubeBase, rows, "risk_level").find((r) => r.value === "Severo")?.cases ?? 0;
  return severe / total;
}

export function topValue(aggregated: readonly Aggregated[]): Aggregated | null {
  let top: Aggregated | null = null;
  for (const entry of aggregated) if (top === null || entry.cases > top.cases) top = entry;
  return top;
}
