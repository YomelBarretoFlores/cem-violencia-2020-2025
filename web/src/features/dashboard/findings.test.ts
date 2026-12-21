import { describe, expect, it } from "vitest";
import { loadBreakdownCube, loadCubeBase, loadFormsCube, loadManifest, loadPopulation } from "@/data/artifacts";
import { distribution, type Selection } from "@/domain";
import { departmentRates } from "@/domain/map";
import {
  ageFinding,
  bondFinding,
  buildHighlights,
  casesShare,
  formsFinding,
  mapFinding,
  trendFinding,
  typeRiskFinding,
} from "./findings";
import { buildDashboardView } from "./viewModel";

const data = { cubeBase: loadCubeBase(), population: loadPopulation(), manifest: loadManifest() };
const national: Selection = { year: 2025, department: null, violenceType: null, risk: null };
const cusco: Selection = { ...national, department: "Cusco" };
const allYears: Selection = { ...national, year: null };

describe("casesShare", () => {
  it("says how many in ten, rounding honestly", () => {
    expect(casesShare(0.68)).toBe("casi 7 de cada 10 casos");
    expect(casesShare(0.7)).toBe("7 de cada 10 casos");
    expect(casesShare(0.73)).toBe("más de 7 de cada 10 casos");
  });

  it("handles halves, small shares and almost everything", () => {
    expect(casesShare(0.5)).toBe("la mitad de los casos");
    expect(casesShare(0.47)).toBe("casi la mitad de los casos");
    expect(casesShare(0.042)).toBe("el 4% de los casos");
    expect(casesShare(0.97)).toBe("casi todos los casos");
    expect(casesShare(1)).toBe("todos los casos");
  });
});

describe("distribution findings (real data)", () => {
  it("age: names the largest known group with its share", async () => {
    const rows = distribution(await loadBreakdownCube("age_group"), national, "age_group");
    const top = rows[0];
    expect(top?.label).toBe("18 a 59 años");
    expect(ageFinding(rows)).toBe(`${capitalize(casesShare(top?.share ?? 0))} son de mujeres de 18 a 59 años`);
  });

  it("bond: names the most frequent category", async () => {
    const rows = distribution(await loadBreakdownCube("aggressor_bond"), cusco, "aggressor_bond");
    const finding = bondFinding(rows);
    expect(finding).toContain(`«${rows[0]?.label.toLocaleLowerCase("es-PE")}»`);
    expect(finding).toContain(casesShare(rows[0]?.share ?? 0));
  });

  it("forms: uses the share of cases and says one case can have several forms", async () => {
    const view = buildDashboardView(data, national);
    const rows = distribution(await loadFormsCube(), national, "aggression_form", view.cases);
    const finding = formsFinding(rows);
    expect(finding).toContain(rows[0]?.label ?? "?");
    expect(finding).toContain(casesShare(rows[0]?.share ?? 0));
  });

  it("is null when there is nothing to say", () => {
    expect(ageFinding([])).toBeNull();
    expect(bondFinding([])).toBeNull();
    expect(formsFinding([])).toBeNull();
  });

  it("ignores 'Sin información' as the headline", () => {
    const rows = [
      { label: "Sin información", cases: 80, share: 0.8 },
      { label: "0 a 17 años", cases: 20, share: 0.2 },
    ];
    expect(ageFinding(rows)).toBe("2 de cada 10 casos son de mujeres de 0 a 17 años");
    expect(ageFinding([{ label: "Sin información", cases: 5, share: 1 }])).toBeNull();
  });
});

describe("typeRiskFinding", () => {
  it("points at the type with the largest severe share", () => {
    const { typeByRisk } = buildDashboardView(data, national);
    const finding = typeRiskFinding(typeByRisk);
    const share = (t: (typeof typeByRisk)[number]) => {
      const total = t.values.Leve + t.values.Moderado + t.values.Severo;
      return total ? t.values.Severo / total : 0;
    };
    const best = [...typeByRisk].sort((a, b) => share(b) - share(a))[0];
    expect(finding).toContain(`violencia ${best?.label.toLocaleLowerCase("es-PE")}`);
    expect(finding).toContain("riesgo severo");
    expect(finding).toContain("más alta");
  });

  it("is null when no case has severe risk", () => {
    expect(typeRiskFinding([{ label: "Física", values: { Leve: 4, Moderado: 2, Severo: 0 } }])).toBeNull();
  });
});

describe("trendFinding", () => {
  it("names the busiest month of the selected year", () => {
    const view = buildDashboardView(data, national);
    const finding = trendFinding(view.trend, 2025);
    const peak = view.trend.filter((p) => p.year === 2025).sort((a, b) => (b.cases ?? 0) - (a.cases ?? 0))[0];
    const month = new Intl.DateTimeFormat("es-PE", { month: "long", timeZone: "UTC" })
      .format(new Date(Date.UTC(2025, (peak?.month ?? 1) - 1, 1)))
      .toLocaleLowerCase("es-PE");
    expect(finding).toBe(`En 2025, el mes con más casos fue ${month}`);
  });

  it("without a year, names the month and year across the whole period", () => {
    const view = buildDashboardView(data, allYears);
    const finding = trendFinding(view.trend, null);
    expect(finding).toMatch(/^Entre 2020 y 2025, el mes con más casos fue \p{Ll}+ de \d{4}$/u);
  });

  it("is null when the selection has no cases", () => {
    expect(trendFinding([{ year: 2025, month: 1, cases: 0 }], 2025)).toBeNull();
  });
});

describe("mapFinding", () => {
  const rows = departmentRates(data.cubeBase, data.population, national, 2025).sort((a, b) => b.rate - a.rate);

  it("names the department with the highest rate", () => {
    const finding = mapFinding(rows, 2025, null);
    expect(finding).toContain(`${rows[0]?.department} tiene la tasa más alta de 2025`);
  });

  it("says where the selected department ranks", () => {
    const rank = rows.findIndex((r) => r.department === "Cusco") + 1;
    expect(mapFinding(rows, 2025, "Cusco")).toBe(`Cusco ocupa el puesto ${rank} de ${rows.length} en la tasa de 2025`);
  });

  it("is null without rows", () => {
    expect(mapFinding([], 2025, null)).toBeNull();
  });
});

describe("buildHighlights", () => {
  const view = (selection: Selection) => buildDashboardView(data, selection);

  it("national 2025: top department, most frequent type and the change in severe share", () => {
    const sentences = buildHighlights(data, national, view(national).comparison);
    expect(sentences.length).toBeGreaterThanOrEqual(3);
    expect(sentences[0]).toMatch(/^\p{L}[\p{L} ]* concentra .+ de la selección\.$/u);
    expect(sentences.some((s) => s.startsWith("La violencia ") && s.includes("es la más frecuente"))).toBe(true);
    expect(sentences.some((s) => s.includes("riesgo severo") && s.includes("2024"))).toBe(true);
  });

  it("does not repeat a filter the reader already chose", () => {
    const sentences = buildHighlights(data, cusco, view(cusco).comparison);
    expect(sentences.join(" ")).not.toContain("concentra");
  });

  it("without a year there is no change to report", () => {
    const sentences = buildHighlights(data, allYears, null);
    expect(sentences.join(" ")).not.toContain("riesgo severo");
    expect(sentences.length).toBeGreaterThanOrEqual(1);
  });

  it("says so when the selection has no cases", () => {
    const none = buildHighlights(data, { ...national, violenceType: "Inexistente" }, null);
    expect(none).toEqual(["No hay casos registrados con esta selección."]);
  });
});

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase("es-PE") + text.slice(1);
}
