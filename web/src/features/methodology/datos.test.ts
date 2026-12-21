import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "@/data/artifacts";
import {
  caseVariantRows,
  departmentGaps,
  duplicateSummary,
  lowestMonths,
  monthCoverage,
  monthlyComparison,
  sentinelPivot,
  sourceFacts,
} from "./datos";
import { loadCleaning, loadQuality, loadStats } from "./load";

const quality = loadQuality();
const manifest = loadManifest();
const cube = loadCubeBase();

describe("sourceFacts", () => {
  it("reports the shape of the loaded table and that cleaning preserves it", () => {
    expect(sourceFacts(quality, loadCleaning())).toEqual({
      rows: 798329,
      columns: 25,
      firstDate: "2020-01-01",
      lastDate: "2025-12-31",
      rowsAfterCleaning: 798329,
      droppedColumns: 5,
    });
  });
});

describe("monthCoverage", () => {
  it("lists the months missing from each year", () => {
    const rows = monthCoverage(manifest);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual({ year: 2020, present: [1, 2, 3, 7, 8, 9, 10, 11, 12], missing: [4, 5, 6] });
    expect(rows.filter((r) => r.missing.length > 0).map((r) => r.year)).toEqual([2020]);
  });
});

describe("monthlyComparison", () => {
  const rows = monthlyComparison(cube, manifest, 2020, 2021);

  it("covers only the months present in the studied year", () => {
    expect(rows.map((r) => r.month)).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
  });

  it("matches the yearly total of the statistics report", () => {
    const total = rows.reduce((sum, r) => sum + r.cases, 0);
    const reported = loadStats().yearly_counts_all_years.totals.find((t) => t.year === 2020)?.cases;
    expect(total).toBe(reported);
  });

  it("expresses each month as a share of the same month in the base year", () => {
    const july = rows.find((r) => r.month === 7);
    expect(july?.cases).toBe(4862);
    expect(july?.baseCases).toBe(11107);
    expect(july?.share).toBeCloseTo(4862 / 11107, 10);
  });

  it("finds the three lowest months: July to September", () => {
    expect(lowestMonths(rows, 3)).toEqual([7, 8, 9]);
  });
});

describe("departmentGaps", () => {
  it("ranks departments by their July-September 2020 cases relative to 2021, without the unknown bucket", () => {
    const gaps = departmentGaps(cube, 2020, 2021, [7, 8, 9], 5);
    expect(gaps).toHaveLength(5);
    expect(gaps.map((g) => g.department)).not.toContain("Sin información");
    const shares = gaps.map((g) => g.share);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(gaps[0]?.cases).toBeLessThan(gaps[0]?.baseCases ?? 0);
  });
});

describe("sentinelPivot", () => {
  it("pivots counts by year and totals them", () => {
    const department = sentinelPivot(quality).find((r) => r.column === "department");
    expect(department?.byYear[2025]).toBe(31);
    expect(department?.total).toBe(92);
  });
});

describe("caseVariantRows", () => {
  it("points each spelling variant to the most frequent one", () => {
    const row = caseVariantRows(quality).find((r) => r.variant === "Vínculo Relacional de Pareja");
    expect(row).toMatchObject({ column: "aggressor_bond", count: 94086, preferred: "Vínculo relacional de pareja", preferredCount: 341196 });
  });

  it("covers every variant listed by the quality report", () => {
    const expected = Object.values(quality.case_variants).reduce((n, pairs) => n + pairs.length, 0);
    expect(caseVariantRows(quality)).toHaveLength(expected);
  });
});

describe("duplicateSummary", () => {
  it("gives the share of fully duplicated rows", () => {
    const d = duplicateSummary(quality);
    expect(d).toMatchObject({ rows: 15084, groups: 6490 });
    expect(d.share).toBeCloseTo(15084 / 798329, 10);
  });
});
