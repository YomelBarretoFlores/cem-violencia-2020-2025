import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "../data/artifacts";
import { aggregateBy, filterRows, selectionFilters, sumCases } from "./cube";
import { fixtureCube } from "./testCubes";

describe("filterRows", () => {
  it("applies every non-null filter and ignores null/undefined", () => {
    const rows = filterRows(fixtureCube, { year: 2025, department: "Cusco", violence_type: null, risk_level: undefined });
    expect(sumCases(rows)).toBe(21);
    expect(filterRows(fixtureCube, {})).toHaveLength(fixtureCube.rows.length);
  });

  it("throws on an unknown dimension", () => {
    expect(() => filterRows(fixtureCube, { colour: "red" })).toThrow(/colour/);
  });

  it("returns nothing for a value the cube does not have", () => {
    expect(filterRows(fixtureCube, { year: 1999 })).toEqual([]);
    expect(filterRows(fixtureCube, { department: "Atlantis" })).toEqual([]);
  });

  it("matches the manifest total on the real cube", () => {
    const cube = loadCubeBase();
    expect(sumCases(filterRows(cube, {}))).toBe(loadManifest().total_cases);
  });
});

describe("sumCases", () => {
  it("adds the last column", () => {
    expect(sumCases(fixtureCube.rows)).toBe(90);
    expect(sumCases([])).toBe(0);
  });
});

describe("aggregateBy", () => {
  it("returns one entry per value in cube order, zeros included", () => {
    const rows = filterRows(fixtureCube, { year: 2024 });
    expect(aggregateBy(fixtureCube, rows, "department")).toEqual([
      { value: "Lima", cases: 30 },
      { value: "Cusco", cases: 5 },
      { value: "Sin información", cases: 0 },
    ]);
    expect(aggregateBy(fixtureCube, rows, "year")).toEqual([
      { value: 2024, cases: 35 },
      { value: 2025, cases: 0 },
    ]);
  });

  it("throws on an unknown dimension", () => {
    expect(() => aggregateBy(fixtureCube, fixtureCube.rows, "colour")).toThrow();
  });
});

describe("selectionFilters", () => {
  const selection = { year: 2025, department: "Lima", violenceType: "Física", risk: "Severo" as const };

  it("maps selection fields to cube dimensions", () => {
    expect(selectionFilters(selection)).toEqual({
      year: 2025,
      department: "Lima",
      violence_type: "Física",
      risk_level: "Severo",
    });
  });

  it("drops the ignored fields", () => {
    expect(selectionFilters(selection, { ignore: ["year", "risk"] })).toEqual({
      department: "Lima",
      violence_type: "Física",
    });
  });
});
