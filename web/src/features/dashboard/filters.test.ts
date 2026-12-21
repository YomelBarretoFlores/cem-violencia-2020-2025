import { describe, expect, it } from "vitest";
import { loadCubeBase } from "@/data/artifacts";
import { defaultSelection, selectionDomain } from "@/domain";
import { activeFilters } from "./filters";

const domain = selectionDomain(loadCubeBase());
const initial = defaultSelection(domain);

describe("activeFilters", () => {
  it("is empty for the default selection", () => {
    expect(activeFilters(initial, initial)).toEqual([]);
  });

  it("lists each changed filter with the patch that clears it", () => {
    const selection = { year: null, department: "Cusco", violenceType: "Física", risk: "Severo" as const };
    expect(activeFilters(selection, initial)).toEqual([
      { label: "Todos los años", clear: { year: initial.year } },
      { label: "Cusco", clear: { department: null } },
      { label: "Violencia física", clear: { violenceType: null } },
      { label: "Riesgo severo", clear: { risk: null } },
    ]);
  });

  it("names a specific year that is not the default", () => {
    const earlier = domain.years[0] ?? 2020;
    expect(activeFilters({ ...initial, year: earlier }, initial)[0]).toEqual({ label: String(earlier), clear: { year: initial.year } });
  });
});
