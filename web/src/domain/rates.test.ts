import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadPopulation } from "../data/artifacts";
import { ratePer100k, selectionRate, womenFor } from "./rates";
import { defaultSelection, selectionDomain } from "./selection";
import { fixtureCube, fixturePopulation } from "./testCubes";

describe("ratePer100k", () => {
  it("scales cases by women", () => {
    expect(ratePer100k(50, 1000)).toBe(5000);
  });
  it("rejects a non-positive population", () => {
    expect(() => ratePer100k(1, 0)).toThrow();
  });
});

describe("womenFor", () => {
  it("sums departments when none is given and filters otherwise", () => {
    expect(womenFor(fixturePopulation, 2025, null)).toBe(1500);
    expect(womenFor(fixturePopulation, 2025, "Cusco")).toBe(500);
  });
  it("throws when nothing matches", () => {
    expect(() => womenFor(fixturePopulation, 1999, null)).toThrow();
    expect(() => womenFor(fixturePopulation, 2025, "Atlantis")).toThrow();
  });
});

describe("selectionRate", () => {
  const base = defaultSelection(selectionDomain(fixtureCube));

  it("excludes the unknown department from cases", () => {
    expect(selectionRate(fixtureCube, fixturePopulation, base)).toEqual({
      cases: 51,
      women: 1500,
      rate: (51 / 1500) * 100_000,
    });
  });

  it("uses the selected department", () => {
    const result = selectionRate(fixtureCube, fixturePopulation, { ...base, department: "Lima" });
    expect(result).toEqual({ cases: 30, women: 1000, rate: 3000 });
  });

  it("is null when all years are selected", () => {
    expect(selectionRate(fixtureCube, fixturePopulation, { ...base, year: null })).toBeNull();
  });

  it("matches department_rates.json for 2025", () => {
    const cube = loadCubeBase();
    const population = loadPopulation();
    const rates = loadDepartmentRates().rows.filter((r) => r.year === 2025);
    const selection = defaultSelection(selectionDomain(cube));
    const national = selectionRate(cube, population, selection);
    expect(national?.rate).toBeCloseTo(rates[0]?.national_rate ?? NaN, 9);
    const ayacucho = selectionRate(cube, population, { ...selection, department: "Ayacucho" });
    expect(ayacucho?.rate).toBeCloseTo(rates.find((r) => r.department === "Ayacucho")?.rate ?? NaN, 9);
  });
});
