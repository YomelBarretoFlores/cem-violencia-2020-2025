import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { loadDepartmentShapes } from "@/data/geo";
import { defaultSelection, selectionDomain } from "@/domain";
import { buildMapView, describeMapScope, levelRule, profileSentence } from "./mapView";

const data = {
  cubeBase: loadCubeBase(),
  population: loadPopulation(),
  manifest: loadManifest(),
  published: loadDepartmentRates(),
};
const base = defaultSelection(selectionDomain(data.cubeBase));

describe("buildMapView", () => {
  it("shows the selected year with one value per shape name", () => {
    const view = buildMapView(data, { ...base, year: 2023 });
    expect(view.year).toBe(2023);
    expect(view.usesLatestYear).toBe(false);
    const names = loadDepartmentShapes().features.map((f) => f.properties.name);
    expect(names).toHaveLength(25);
    expect(Object.keys(view.values).sort()).toEqual([...names].sort());
  });

  it("falls back to the latest year and says so when all years are selected", () => {
    const view = buildMapView(data, { ...base, year: null });
    expect(view.year).toBe(2025);
    expect(view.usesLatestYear).toBe(true);
  });

  it("keeps the same breaks across years and departments", () => {
    const a = buildMapView(data, { ...base, year: 2021 }).breaks;
    const b = buildMapView(data, { ...base, year: 2025, department: "Cusco" }).breaks;
    expect(a).toEqual(b);
  });

  it("ranks departments by rate and builds the profile of the selected one", () => {
    const published = data.published.rows.filter((r) => r.year === 2025);
    const top = [...published].sort((a, b) => b.rate - a.rate)[0];
    const view = buildMapView(data, { ...base, department: top?.department ?? null });
    expect(view.profile?.rank).toBe(1);
    expect(view.profile?.department).toBe(top?.department);
    expect(view.rows[0]?.department).toBe(top?.department);
  });

  it("has no profile without a selected department", () => {
    expect(buildMapView(data, base).profile).toBeNull();
  });
});

describe("profileSentence", () => {
  it("states rate, ratio to the national rate and rank in plain Spanish", () => {
    const sentence = profileSentence({
      department: "Ayacucho",
      year: 2025,
      cases: 1,
      women: 1,
      rate: 1613.4,
      nationalRate: 819,
      ratio: 1.97,
      rank: 1,
      total: 25,
      interval: null,
    });
    expect(sentence).toBe(
      "Ayacucho registra 1,613.4 casos por 100,000 mujeres, 1.97 veces la tasa nacional; ocupa el puesto 1 de 25.",
    );
  });
});

describe("describeMapScope", () => {
  it("names the year, the latest-year fallback and the active filters", () => {
    expect(describeMapScope(2025, true, { ...base, violenceType: "Física", risk: "Severo" })).toBe(
      "Año 2025 (último año disponible). Violencia física, riesgo severo.",
    );
    expect(describeMapScope(2021, false, base)).toBe("Año 2021. Todos los tipos de violencia y niveles de riesgo.");
  });
});

describe("traffic-light levels and top 10", () => {
  it("classifies every department against the national rate of the same selection", () => {
    const view = buildMapView(data, { ...base, year: 2025 });
    expect(Object.keys(view.levels)).toHaveLength(25);
    expect(view.levels.Ayacucho).toBe("alta");
    expect(view.levels.Lima).toBe("baja");
    const national = data.published.rows.find((r) => r.year === 2025)?.national_rate ?? NaN;
    expect(view.nationalRate).toBeCloseTo(national, 9);
  });

  it("lists ten departments from highest to lowest rate with their change on common months", () => {
    const view = buildMapView(data, { ...base, year: 2025 });
    expect(view.top).toHaveLength(10);
    const rates = view.top.map((r) => r.rate);
    expect([...rates].sort((a, b) => b - a)).toEqual(rates);
    expect(view.comparison).toEqual({ earlier: 2024, later: 2025, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    expect(view.top.every((r) => r.change !== undefined)).toBe(true);
  });

  it("compares 2021 with 2020 on the months 2020 has", () => {
    const view = buildMapView(data, { ...base, year: 2021 });
    expect(view.comparison?.months).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
  });

  it("has no comparison for the first year", () => {
    const view = buildMapView(data, { ...base, year: 2020 });
    expect(view.comparison).toBeNull();
    expect(view.top.every((r) => r.change === null)).toBe(true);
  });
});

describe("levelRule", () => {
  it("states the thresholds with the national rate of the selection", () => {
    expect(levelRule(818.33)).toContain("20% o más por encima de la tasa nacional (818.3)");
    expect(levelRule(null)).toBe("");
  });
});
