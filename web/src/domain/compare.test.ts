import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "../data/artifacts";
import { compareYears } from "./compare";
import { defaultSelection, selectionDomain } from "./selection";
import { fixtureCube, fixtureMonths } from "./testCubes";

const base = defaultSelection(selectionDomain(fixtureCube));

describe("compareYears", () => {
  it("uses only the months both years have and ignores selection.year", () => {
    const result = compareYears(fixtureCube, base, 2024, 2025, fixtureMonths);
    expect(result.months).toEqual([1, 2]);
    expect(result.earlier).toEqual({ year: 2024, cases: 35 });
    expect(result.later).toEqual({ year: 2025, cases: 51 });
    expect(result.change).toBeCloseTo(51 / 35 - 1, 12);
  });

  it("applies the other selection filters", () => {
    const result = compareYears(fixtureCube, { ...base, department: "Cusco" }, 2024, 2025, fixtureMonths);
    expect(result.earlier.cases).toBe(5);
    expect(result.later.cases).toBe(21);
  });

  it("has no change when the earlier year has no cases", () => {
    const selection = { ...base, department: "Cusco", violenceType: "Psicológica" };
    const result = compareYears(fixtureCube, selection, 2024, 2025, fixtureMonths);
    expect(result.earlier.cases).toBe(0);
    expect(result.change).toBeNull();
  });

  it("compares 2020 on the shared months on the real data", () => {
    const result = compareYears(loadCubeBase(), { ...base, department: null }, 2020, 2021, loadManifest().months_by_year);
    expect(result.months).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
    expect(result.change).not.toBeNull();
  });
});
