import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "../data/artifacts";
import { defaultSelection, selectionDomain } from "./selection";
import { fixtureCube, fixtureMonths } from "./testCubes";
import { monthlySeries } from "./trend";

const base = defaultSelection(selectionDomain(fixtureCube));
const at = (series: ReturnType<typeof monthlySeries>, year: number, month: number) =>
  series.find((p) => p.year === year && p.month === month)?.cases;

describe("monthlySeries", () => {
  it("covers every year x 12 months ascending and ignores selection.year", () => {
    const series = monthlySeries(fixtureCube, { ...base, year: 2024 }, fixtureMonths);
    expect(series).toHaveLength(24);
    expect(series[0]).toEqual({ year: 2024, month: 1, cases: 30 });
    expect(series.at(-1)).toEqual({ year: 2025, month: 12, cases: null });
    expect(at(series, 2025, 3)).toBe(4);
  });

  it("marks months without data as null, never 0, and keeps real zeros", () => {
    const series = monthlySeries(fixtureCube, { ...base, violenceType: "Física" }, fixtureMonths);
    expect(at(series, 2024, 3)).toBeNull();
    expect(at(series, 2025, 3)).toBe(0);
  });

  it("applies department, type and risk filters", () => {
    const series = monthlySeries(fixtureCube, { ...base, department: "Cusco", risk: "Leve" }, fixtureMonths);
    expect(at(series, 2025, 2)).toBe(15);
    expect(at(series, 2025, 1)).toBe(6);
  });

  it("leaves April-June 2020 empty on the real data and sums to the total", () => {
    const manifest = loadManifest();
    const series = monthlySeries(loadCubeBase(), { ...base, year: null }, manifest.months_by_year);
    for (const month of [4, 5, 6]) expect(at(series, 2020, month)).toBeNull();
    const total = series.reduce((sum, p) => sum + (p.cases ?? 0), 0);
    expect(total).toBe(manifest.total_cases);
  });
});
