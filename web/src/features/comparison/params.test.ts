import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "@/data/artifacts";
import { comparisonDomain, defaultParams, parseParams, serializeParams } from "./params";

const domain = comparisonDomain(loadCubeBase(), loadManifest().months_by_year);

describe("comparison params", () => {
  it("only offers complete years for the department comparison", () => {
    expect(domain.years[0]).toBe(2020);
    expect(domain.completeYears).toEqual([2021, 2022, 2023, 2024, 2025]);
  });

  it("defaults to the two latest years and Ayacucho, Lima and Cusco", () => {
    expect(defaultParams(domain)).toEqual({
      yearA: 2024,
      yearB: 2025,
      department: null,
      violenceType: null,
      risk: null,
      departments: ["Ayacucho", "Lima", "Cusco"],
      year: 2025,
    });
    expect(parseParams("", domain)).toEqual(defaultParams(domain));
  });

  it("serializes nothing for the defaults", () => {
    expect(serializeParams(defaultParams(domain), domain)).toBe("");
  });

  it("round-trips every parameter", () => {
    const params = {
      yearA: 2020,
      yearB: 2021,
      department: "Cusco",
      violenceType: "Sexual",
      risk: "Severo" as const,
      departments: ["Puno", "Lima"],
      year: 2023,
    };
    const search = serializeParams(params, domain);
    expect(search).toContain("a=2020");
    expect(search).toContain("deps=Puno%2CLima");
    expect(parseParams(search, domain)).toEqual(params);
  });

  it("keeps an explicit empty department list", () => {
    const params = { ...defaultParams(domain), departments: [] };
    expect(parseParams(serializeParams(params, domain), domain).departments).toEqual([]);
  });

  it("ignores invalid values", () => {
    const parsed = parseParams(
      "?a=1999&b=zz&departamento=Atlantis&tipo=x&riesgo=y&deps=Lima,Atlantis,Lima,Puno,Cusco,Tacna&anio=2020",
      domain,
    );
    expect(parsed).toEqual({ ...defaultParams(domain), departments: ["Lima", "Puno", "Cusco"] });
  });

  it("falls back to the defaults when both years are the same", () => {
    expect(parseParams("?a=2022&b=2022", domain)).toMatchObject({ yearA: 2024, yearB: 2025 });
  });
});
