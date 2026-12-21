import type { Cube } from "../data/schemas";
import type { MonthsByYear } from "./calendar";
import { dimensionPosition, filterRows, selectionFilters } from "./cube";
import type { Selection } from "./selection";

export type MonthlyPoint = { year: number; month: number; cases: number | null };

export function monthlySeries(cubeBase: Cube, selection: Selection, monthsByYear: MonthsByYear): MonthlyPoint[] {
  const rows = filterRows(cubeBase, selectionFilters(selection, { ignore: ["year"] }));
  const yearAt = dimensionPosition(cubeBase, "year");
  const monthAt = dimensionPosition(cubeBase, "month");
  const years = cubeBase.values.year ?? [];
  const months = cubeBase.values.month ?? [];
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = `${years[row[yearAt] ?? -1]}-${months[row[monthAt] ?? -1]}`;
    totals.set(key, (totals.get(key) ?? 0) + (row.at(-1) ?? 0));
  }
  return Object.keys(monthsByYear)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((year) =>
      Array.from({ length: 12 }, (_, i) => {
        const month = i + 1;
        const hasData = monthsByYear[String(year)]?.includes(month) ?? false;
        return { year, month, cases: hasData ? (totals.get(`${year}-${month}`) ?? 0) : null };
      }),
    );
}
