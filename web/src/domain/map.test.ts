import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "../data/artifacts";
import {
  completeYears,
  departmentProfile,
  departmentRates,
  mapBreaks,
  mapYear,
} from "./map";
import { defaultSelection, selectionDomain, type Selection } from "./selection";
import { fixtureCube, fixturePopulation } from "./testCubes";

const base: Selection = { ...defaultSelection(selectionDomain(fixtureCube)), year: 2025 };

describe("completeYears", () => {
  it("keeps only years with all twelve months", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(completeYears({ "2022": [1, 2], "2021": twelve, "2023": twelve })).toEqual([2021, 2023]);
  });
});

describe("mapYear", () => {
  it("uses the selected year, else the latest", () => {
    expect(mapYear({ ...base, year: 2021 }, [2021, 2025])).toBe(2021);
    expect(mapYear({ ...base, year: null }, [2021, 2025, 2023])).toBe(2025);
  });
});

describe("departmentRates", () => {
  it("returns one row per known department, leaving out unknown-department cases", () => {
    expect(departmentRates(fixtureCube, fixturePopulation, base, 2025)).toEqual([
      { department: "Lima", cases: 30, women: 1000, rate: 3000 },
      { department: "Cusco", cases: 21, women: 500, rate: 4200 },
    ]);
  });

  it("honours type and risk but ignores the selected department and year", () => {
    const selection = { ...base, year: null, department: "Lima", violenceType: "Física" };
    const rows = departmentRates(fixtureCube, fixturePopulation, selection, 2025);
    expect(rows.map((r) => [r.department, r.cases])).toEqual([
      ["Lima", 30],
      ["Cusco", 6],
    ]);
  });

  it("reports zero for a department without cases", () => {
    const rows = departmentRates(fixtureCube, fixturePopulation, { ...base, risk: "Moderado" }, 2025);
    expect(rows.find((r) => r.department === "Lima")).toEqual({ department: "Lima", cases: 0, women: 1000, rate: 0 });
  });

  it("matches department_rates.json for 2025 to 1e-9", () => {
    const rows = departmentRates(loadCubeBase(), loadPopulation(), { ...base, year: 2025 }, 2025);
    const published = loadDepartmentRates().rows.filter((r) => r.year === 2025);
    expect(rows).toHaveLength(25);
    expect(published).toHaveLength(25);
    for (const row of rows) {
      const match = published.find((p) => p.department === row.department);
      expect(match).toBeDefined();
      expect(Math.abs(row.rate - (match?.rate ?? NaN))).toBeLessThan(1e-9);
      expect(row.cases).toBe(match?.cases);
      expect(row.women).toBe(match?.women);
    }
  });
});

describe("mapBreaks", () => {
  it("returns six rounded, non-decreasing breaks spanning every department-year rate", () => {
    const breaks = mapBreaks(fixtureCube, fixturePopulation, base, [2024, 2025]);
    expect(breaks).toHaveLength(6);
    expect(breaks[0]).toBe(1000);
    expect(breaks.at(-1)).toBe(4200);
    expect([...breaks].sort((a, b) => a - b)).toEqual(breaks);
  });

  it("does not depend on the shown year or department, so years stay comparable", () => {
    const a = mapBreaks(fixtureCube, fixturePopulation, { ...base, year: 2024 }, [2024, 2025]);
    const b = mapBreaks(fixtureCube, fixturePopulation, { ...base, year: null, department: "Cusco" }, [2024, 2025]);
    expect(a).toEqual(b);
  });

  it("covers the real complete years with the published rates", () => {
    const years = completeYears(loadManifest().months_by_year);
    expect(years).toEqual([2021, 2022, 2023, 2024, 2025]);
    const breaks = mapBreaks(loadCubeBase(), loadPopulation(), { ...base, year: 2025 }, years);
    const rates = loadDepartmentRates().rows.filter((r) => years.includes(r.year)).map((r) => r.rate);
    expect(breaks[0]).toBe(Math.floor(Math.min(...rates)));
    expect(breaks.at(-1)).toBe(Math.ceil(Math.max(...rates)));
  });
});

describe("departmentProfile", () => {
  it("gives rate, ratio to the national rate and rank", () => {
    const profile = departmentProfile(fixtureCube, fixturePopulation, base, 2025, "Lima", null);
    expect(profile).toMatchObject({ department: "Lima", cases: 30, women: 1000, rate: 3000, rank: 2, total: 2 });
    // National: 51 cases over 1,500 women.
    expect(profile.ratio).toBeCloseTo(3000 / ((51 / 1500) * 100_000), 12);
    expect(profile.interval).toBeNull();
  });

  it("matches the published interval, ratio and rank when no type or risk is chosen", () => {
    const published = loadDepartmentRates();
    const rows2025 = published.rows.filter((r) => r.year === 2025);
    const top = [...rows2025].sort((a, b) => b.rate - a.rate)[0];
    expect(top).toBeDefined();
    const profile = departmentProfile(
      loadCubeBase(),
      loadPopulation(),
      { ...base, year: 2025 },
      2025,
      top?.department ?? "",
      published,
    );
    expect(profile.rank).toBe(1);
    expect(profile.total).toBe(25);
    expect(profile.ratio).toBeCloseTo(top?.ratio_to_national ?? NaN, 9);
    expect(profile.interval).toEqual({ low: top?.ci_low, high: top?.ci_high });
  });

  it("drops the interval when a type or risk filter is active", () => {
    const published = loadDepartmentRates();
    const profile = departmentProfile(
      loadCubeBase(),
      loadPopulation(),
      { ...base, violenceType: "Física" },
      2025,
      "Cusco",
      published,
    );
    expect(profile.interval).toBeNull();
  });
});
