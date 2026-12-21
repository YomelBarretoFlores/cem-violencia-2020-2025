export type MonthsByYear = Record<string, readonly number[]>;

export function commonMonths(monthsByYear: MonthsByYear, years: number[]): number[] {
  const lists = years.map((year) => {
    const months = monthsByYear[String(year)];
    if (!months?.length) throw new Error(`No months with data for ${year}`);
    return months;
  });
  const [first = [], ...rest] = lists;
  return first.filter((m) => rest.every((list) => list.includes(m))).sort((a, b) => a - b);
}

export function previousYear(year: number, years: number[]): number | null {
  const sorted = [...years].sort((a, b) => a - b);
  const i = sorted.indexOf(year);
  return i > 0 ? (sorted[i - 1] ?? null) : null;
}
