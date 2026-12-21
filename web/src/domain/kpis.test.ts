import { describe, expect, it } from "vitest";
import { severeShare, topValue } from "./kpis";
import { defaultSelection, selectionDomain } from "./selection";
import { fixtureCube } from "./testCubes";

const base = defaultSelection(selectionDomain(fixtureCube));

describe("severeShare", () => {
  it("is the Severo share of the selection", () => {
    expect(severeShare(fixtureCube, base)).toBeCloseTo(30 / 55, 12);
  });

  it("ignores the risk filter", () => {
    expect(severeShare(fixtureCube, { ...base, risk: "Leve" })).toBeCloseTo(30 / 55, 12);
  });

  it("is null when no cases match", () => {
    expect(severeShare(fixtureCube, { ...base, year: 2024, department: "Cusco", violenceType: "Psicológica" })).toBeNull();
  });
});

describe("topValue", () => {
  it("returns the entry with most cases, the first on ties", () => {
    expect(topValue([{ value: "a", cases: 1 }, { value: "b", cases: 5 }, { value: "c", cases: 5 }])).toEqual({
      value: "b",
      cases: 5,
    });
  });
  it("returns null for an empty list", () => {
    expect(topValue([])).toBeNull();
  });
});
