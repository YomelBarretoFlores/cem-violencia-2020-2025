import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { loadDepartmentShapes } from "@/data/geo";
import { defaultSelection, selectionDomain } from "@/domain";
import { buildMapView, describeMapScope, profileSentence } from "./mapView";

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
