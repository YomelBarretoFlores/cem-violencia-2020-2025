import type { Cube } from "../data/schemas";
import { commonMonths, type MonthsByYear } from "./calendar";
import { aggregateBy, filterRows, selectionFilters, sumCases } from "./cube";
import type { Selection } from "./selection";

export type YearComparison = {
  months: number[];
  earlier: { year: number; cases: number };
  later: { year: number; cases: number };
  change: number | null;
};

export function compareYears(
  cube: Cube,
  selection: Selection,
  yearA: number,
  yearB: number,
  monthsByYear: MonthsByYear,
): YearComparison {
  const months = commonMonths(monthsByYear, [yearA, yearB]);
  const filters = selectionFilters(selection, { ignore: ["year"] });
  const casesIn = (year: number) => {
    const byMonth = aggregateBy(cube, filterRows(cube, { ...filters, year }), "month");
    return sumCases(byMonth.filter((m) => months.includes(Number(m.value))).map((m) => [m.cases]));
  };
  const earlier = { year: yearA, cases: casesIn(yearA) };
  const later = { year: yearB, cases: casesIn(yearB) };
  return { months, earlier, later, change: earlier.cases === 0 ? null : later.cases / earlier.cases - 1 };
}
