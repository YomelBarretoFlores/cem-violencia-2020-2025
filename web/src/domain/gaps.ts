import type { MonthsByYear } from "./calendar";
import type { MonthlyPoint } from "./trend";

export type LowMonth = { year: number; month: number; cases: number; reference: number };

export function missingMonths(monthsByYear: MonthsByYear): Record<string, number[]> {
  return Object.fromEntries(
    Object.entries(monthsByYear).map(([year, months]) => [
      year,
      Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !months.includes(m)),
    ]),
  );
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

// Default 0.6, not 0.5: September 2020 sits at 51% of its usual level. A month is low when it falls below `threshold` x the median of the same calendar month in complete years.
export function lowMonths(series: readonly MonthlyPoint[], threshold = 0.6): LowMonth[] {
  const byYear = new Map<number, MonthlyPoint[]>();
  for (const p of series) byYear.set(p.year, [...(byYear.get(p.year) ?? []), p]);
  const complete = [...byYear.values()].filter(
    (points) => new Set(points.filter((p) => p.cases !== null).map((p) => p.month)).size === 12,
  );
  if (complete.length === 0) return [];
  const reference = (month: number) =>
    median(complete.flatMap((points) => points.filter((p) => p.month === month).map((p) => p.cases ?? 0)));
  const low: LowMonth[] = [];
  for (const p of series) {
    if (p.cases === null) continue;
    const ref = reference(p.month);
    if (p.cases < threshold * ref) low.push({ year: p.year, month: p.month, cases: p.cases, reference: ref });
  }
  return low;
}
