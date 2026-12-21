import { describe, expect, it } from "vitest";
import { loadCubeBase } from "../data/artifacts";
import { defaultSelection, parseSelection, selectionDomain, serializeSelection } from "./selection";
import { fixtureCube } from "./testCubes";

const domain = selectionDomain(fixtureCube);

describe("selectionDomain", () => {
  it("lists years ascending and leaves out the unknown department", () => {
    expect(domain.years).toEqual([2024, 2025]);
    expect(domain.departments).toEqual(["Lima", "Cusco"]);
    expect(domain.violenceTypes).toEqual(["Física", "Psicológica"]);
    expect(domain.risks).toEqual(["Leve", "Moderado", "Severo"]);
  });

  it("matches the real cube", () => {
    const real = selectionDomain(loadCubeBase());
    expect(real.years).toEqual([2020, 2021, 2022, 2023, 2024, 2025]);
    expect(real.departments).toHaveLength(25);
  });
});

describe("defaultSelection", () => {
  it("is the latest year with everything else open", () => {
    expect(defaultSelection(domain)).toEqual({ year: 2025, department: null, violenceType: null, risk: null });
  });
});

describe("parseSelection", () => {
  it("reads the four query parameters", () => {
    const search = "?anio=2024&departamento=Cusco&tipo=F%C3%ADsica&riesgo=Severo";
    expect(parseSelection(search, domain)).toEqual({
      year: 2024,
      department: "Cusco",
      violenceType: "Física",
      risk: "Severo",
    });
  });

  it("falls back to the default for values outside the domain", () => {
    const search = "?anio=1999&departamento=Atlantis&tipo=x&riesgo=Alto";
    expect(parseSelection(search, domain)).toEqual(defaultSelection(domain));
    expect(parseSelection("?anio=abc", domain).year).toBe(2025);
    expect(parseSelection("", domain)).toEqual(defaultSelection(domain));
  });

  it("does not accept the unknown department", () => {
    expect(parseSelection("?departamento=Sin+informaci%C3%B3n", domain).department).toBeNull();
  });

  it("reads anio=todos as all years", () => {
    expect(parseSelection("?anio=todos", domain).year).toBeNull();
  });
});

describe("serializeSelection", () => {
  it("is empty for the default selection", () => {
    expect(serializeSelection(defaultSelection(domain), domain)).toBe("");
  });

  it("writes all years as anio=todos and omits defaults", () => {
    const selection = { ...defaultSelection(domain), year: null, risk: "Leve" as const };
    expect(serializeSelection(selection, domain)).toBe("?anio=todos&riesgo=Leve");
  });

  it("round-trips every combination", () => {
    const years = [...domain.years, null];
    for (const year of years)
      for (const department of [null, ...domain.departments])
        for (const violenceType of [null, ...domain.violenceTypes])
          for (const risk of [null, ...domain.risks]) {
            const selection = { year, department, violenceType, risk };
            const search = serializeSelection(selection, domain);
            expect(parseSelection(search, domain)).toEqual(selection);
          }
  });
});
