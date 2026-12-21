import { describe, expect, it } from "vitest";
import { loadBreakdownCube, loadCubeBase } from "@/data/artifacts";
import { distribution } from "./distribution";
import { filterRows, selectionFilters, sumCases } from "./cube";

describe("distribution", () => {
  const selection = { year: 2025, department: "Cusco", violenceType: null, risk: null };

  it("shares add up to one, sorted by cases, empty values dropped", async () => {
    const rows = distribution(await loadBreakdownCube("age_group"), selection, "age_group");
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1, 12);
    expect(rows.map((r) => r.cases)).toEqual([...rows.map((r) => r.cases)].sort((a, b) => b - a));
    expect(rows.every((r) => r.cases > 0)).toBe(true);
  });

  it("uses the given denominator for multi-valued dimensions", async () => {
    const total = sumCases(filterRows(loadCubeBase(), selectionFilters(selection)));
    const [top] = distribution(await loadBreakdownCube("aggressor_bond"), selection, "aggressor_bond", total);
    expect(top?.share).toBeCloseTo((top?.cases ?? 0) / total, 12);
  });
});
