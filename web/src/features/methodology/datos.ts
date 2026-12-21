import type { Manifest } from "@/data/schemas";
import type { Cube, MethodologyCleaning, MethodologyQuality } from "@/data/schemas";
import { UNKNOWN } from "@/data/constants";
import { aggregateBy, filterRows } from "@/domain";

export function sourceFacts(quality: MethodologyQuality, cleaning: MethodologyCleaning) {
  return {
    rows: quality.rows,
    columns: quality.columns.length,
    firstDate: quality.date_range[0],
    lastDate: quality.date_range[1],
    rowsAfterCleaning: cleaning.rows_after,
    droppedColumns: cleaning.dropped_columns.length,
  };
}

export function monthCoverage(manifest: Manifest) {
  return Object.entries(manifest.months_by_year)
    .map(([year, months]) => ({
      year: Number(year),
      present: [...months].sort((a, b) => a - b),
      missing: Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !months.includes(m)),
    }))
    .sort((a, b) => a.year - b.year);
}

const casesByMonth = (cube: Cube, year: number) =>
  new Map(aggregateBy(cube, filterRows(cube, { year }), "month").map((a) => [Number(a.value), a.cases]));

export type MonthComparison = { month: number; cases: number; baseCases: number; share: number };

export function monthlyComparison(cube: Cube, manifest: Manifest, year: number, baseYear: number): MonthComparison[] {
  const months = manifest.months_by_year[String(year)] ?? [];
  const own = casesByMonth(cube, year);
  const base = casesByMonth(cube, baseYear);
  return [...months]
    .sort((a, b) => a - b)
    .map((month) => {
      const cases = own.get(month) ?? 0;
      const baseCases = base.get(month) ?? 0;
      return { month, cases, baseCases, share: baseCases > 0 ? cases / baseCases : 0 };
    });
}

export function lowestMonths(rows: readonly MonthComparison[], count: number): number[] {
  return [...rows]
    .sort((a, b) => a.share - b.share)
    .slice(0, count)
    .map((r) => r.month)
    .sort((a, b) => a - b);
}

export function departmentGaps(cube: Cube, year: number, baseYear: number, months: readonly number[], limit: number) {
  const departments = (cube.values.department ?? []).filter((d) => d !== UNKNOWN).map(String);
  const sum = (department: string, y: number) =>
    aggregateBy(cube, filterRows(cube, { year: y, department }), "month")
      .filter((a) => months.includes(Number(a.value)))
      .reduce((total, a) => total + a.cases, 0);
  return departments
    .map((department) => {
      const cases = sum(department, year);
      const baseCases = sum(department, baseYear);
      return { department, cases, baseCases, share: baseCases > 0 ? cases / baseCases : Infinity };
    })
    .filter((g) => Number.isFinite(g.share))
    .sort((a, b) => a.share - b.share)
    .slice(0, limit);
}

export function sentinelPivot(quality: MethodologyQuality) {
  const rows = new Map<string, { column: string; sentinel: string; byYear: Record<number, number>; total: number }>();
  for (const s of quality.sentinels_by_year) {
    const key = `${s.column}|${s.sentinel}`;
    const row = rows.get(key) ?? { column: s.column, sentinel: s.sentinel, byYear: {}, total: 0 };
    row.byYear[s.year] = s.count;
    row.total += s.count;
    rows.set(key, row);
  }
  return [...rows.values()];
}

export function caseVariantRows(quality: MethodologyQuality) {
  return Object.entries(quality.case_variants).flatMap(([column, pairs]) => {
    const counts = new Map((quality.categories[column] ?? []).map((c) => [c.value, c.count]));
    return pairs.map(([a, b]) => {
      const countA = counts.get(a) ?? 0;
      const countB = counts.get(b) ?? 0;
      const [variant, preferred] = countA >= countB ? [b, a] : [a, b];
      return {
        column,
        variant,
        count: counts.get(variant) ?? 0,
        preferred,
        preferredCount: counts.get(preferred) ?? 0,
      };
    });
  });
}

export function duplicateSummary(quality: MethodologyQuality) {
  return { ...quality.duplicates, share: quality.duplicates.rows / quality.rows };
}
