import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "../data/artifacts";
import { formatMonthRange, formatPercent } from "../lib/format";
import {
  compareYearsDetailed,
  comparisonSentences,
  departmentComparisonSentences,
  departmentRateSeries,
  departmentsInYear,
} from "./comparison";
import { defaultSelection, selectionDomain } from "./selection";
import { fixtureCube, fixtureMonths } from "./testCubes";

const cube = loadCubeBase();
const population = loadPopulation();
const rates = loadDepartmentRates();
const months = loadManifest().months_by_year;
const none = { ...defaultSelection(selectionDomain(cube)), year: null };
const noFilters = { violenceType: null, risk: null };

describe("compareYearsDetailed", () => {
  it("2021 vs 2020 uses only the months both years have", () => {
    const result = compareYearsDetailed(cube, none, 2020, 2021, months);
    expect(result.months).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
    expect(result.monthly.map((m) => m.month)).toEqual(result.months);
    expect(result.partial).toEqual([2020]);
  });

  it("2024 vs 2025 uses the twelve months and flags nothing as partial", () => {
    const result = compareYearsDetailed(cube, none, 2024, 2025, months);
    expect(result.months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(result.partial).toEqual([]);
  });

  it("monthly and per-type figures add up to the totals", () => {
    const result = compareYearsDetailed(cube, none, 2020, 2021, months);
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(result.monthly.map((m) => m.earlier))).toBe(result.earlier.cases);
    expect(sum(result.monthly.map((m) => m.later))).toBe(result.later.cases);
    expect(sum(result.byType.map((t) => t.earlier))).toBe(result.earlier.cases);
    expect(sum(result.byType.map((t) => t.later))).toBe(result.later.cases);
    expect(result.casesDelta).toBe(result.later.cases - result.earlier.cases);
  });

  it("applies the type and risk filters to every figure", () => {
    const filtered = compareYearsDetailed(cube, { ...none, violenceType: "Sexual", department: "Cusco" }, 2021, 2022, months);
    expect(filtered.byType.map((t) => t.type)).toEqual(["Sexual"]);
    expect(filtered.byType[0]?.later).toBe(filtered.later.cases);
  });

  it("on the fixture, per-type change is null when the earlier year has no cases of that type", () => {
    const result = compareYearsDetailed(fixtureCube, { ...none, department: "Cusco" }, 2024, 2025, fixtureMonths);
    expect(result.months).toEqual([1, 2]);
    expect(result.byType).toEqual([
      { type: "Física", earlier: 5, later: 6, change: 6 / 5 - 1 },
      { type: "Psicológica", earlier: 0, later: 15, change: null },
    ]);
  });
});

describe("departmentRateSeries", () => {
  const years = [2020, 2021, 2022, 2023, 2024, 2025];

  it("never includes 2020, which lacks months", () => {
    const { years: used, series } = departmentRateSeries(cube, population, ["Ayacucho"], years, noFilters, months);
    expect(used).toEqual([2021, 2022, 2023, 2024, 2025]);
    for (const s of series) expect(s.points.map((p) => p.year)).toEqual(used);
  });

  it("national series with no filters equals the published national rate", () => {
    const { series } = departmentRateSeries(cube, population, [], years, noFilters, months);
    const national = series.find((s) => s.department === null);
    expect(national?.label).toBe("Nacional");
    for (const point of national?.points ?? []) {
      const published = rates.rows.find((r) => r.year === point.year)?.national_rate;
      expect(point.rate).toBeCloseTo(published ?? Number.NaN, 9);
    }
  });

  it("department series equal the published rows", () => {
    const { series } = departmentRateSeries(cube, population, ["Ayacucho", "Lima", "Cusco"], years, noFilters, months);
    expect(series.map((s) => s.label)).toEqual(["Ayacucho", "Lima", "Cusco", "Nacional"]);
    for (const s of series.filter((x) => x.department !== null)) {
      for (const point of s.points) {
        const row = rates.rows.find((r) => r.department === s.department && r.year === point.year);
        expect(point.rate).toBeCloseTo(row?.rate ?? Number.NaN, 9);
        expect(point.cases).toBe(row?.cases);
      }
    }
  });

  it("filters by violence type and risk", () => {
    const all = departmentRateSeries(cube, population, ["Lima"], years, noFilters, months).series[0];
    const sexual = departmentRateSeries(cube, population, ["Lima"], years, { violenceType: "Sexual", risk: null }, months).series[0];
    expect(sexual?.points[0]?.rate).toBeLessThan(all?.points[0]?.rate ?? 0);
  });
});

describe("departmentsInYear", () => {
  it("adds the published interval only when no filter is applied", () => {
    const unfiltered = departmentsInYear(cube, population, rates, ["Ayacucho", "Lima"], 2025, noFilters);
    const row = rates.rows.find((r) => r.department === "Ayacucho" && r.year === 2025);
    expect(unfiltered.rows[0]?.ci).toEqual({ low: row?.ci_low, high: row?.ci_high });
    expect(unfiltered.national.rate).toBeCloseTo(row?.national_rate ?? Number.NaN, 9);
    const filtered = departmentsInYear(cube, population, rates, ["Ayacucho"], 2025, { violenceType: "Sexual", risk: null });
    expect(filtered.rows[0]?.ci).toBeNull();
    expect(filtered.national.ci).toBeNull();
  });
});

describe("comparisonSentences", () => {
  it("states the months, the direction, the percentage and the difference", () => {
    const detail = compareYearsDetailed(cube, none, 2020, 2021, months);
    const [first] = comparisonSentences(detail);
    expect(first).toContain(`En ${formatMonthRange(detail.months)}, 2021 registró `);
    expect(first).toContain(`${formatPercent(Math.abs(detail.change ?? 0), 1)} ${(detail.change ?? 0) > 0 ? "más" : "menos"} casos que 2020`);
    expect(first).toMatch(/\([+\u2212][\d,]+\)\.$/);
  });

  it("says so when the two years are almost equal or the earlier one has no cases", () => {
    const base = compareYearsDetailed(cube, none, 2024, 2025, months);
    const equal = { ...base, change: 0.004, casesDelta: 3 };
    expect(comparisonSentences(equal)[0]).toContain("casi la misma cantidad");
    const zero = { ...base, earlier: { year: 2024, cases: 0 }, change: null };
    expect(comparisonSentences(zero)[0]).toContain("2024 no registró casos");
  });
});

describe("departmentComparisonSentences", () => {
  it("describes the chosen year from the figures, never as prevalence", () => {
    const { series } = departmentRateSeries(cube, population, ["Ayacucho", "Lima"], [2021, 2025], noFilters, months);
    const year = departmentsInYear(cube, population, rates, ["Ayacucho", "Lima"], 2025, noFilters);
    const sentences = departmentComparisonSentences(series, year, 2025);
    expect(sentences.some((s) => s.includes("Ayacucho") && s.includes("2025"))).toBe(true);
    expect(sentences.join(" ")).toMatch(/casos (registrados|atendidos)/);
  });
});
