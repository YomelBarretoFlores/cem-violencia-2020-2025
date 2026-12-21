import { describe, expect, it } from "vitest";
import {
  loadBreakdownCube,
  loadCubeBase,
  loadDepartmentRates,
  loadFormsCube,
  loadManifest,
  loadPopulation,
} from "@/data/artifacts";
import type { Selection } from "@/domain";
import { formatChange, formatInteger, formatPercent, formatRate } from "@/lib/format";
import { buildDashboardView } from "../dashboard/viewModel";
import { buildReportModel, slugify, type ReportInput } from "./reportModel";

const data = {
  cubeBase: loadCubeBase(),
  population: loadPopulation(),
  manifest: loadManifest(),
  published: loadDepartmentRates(),
};
const all: Selection = { year: null, department: null, violenceType: null, risk: null };
const now = new Date(2026, 11, 20, 10, 30);

async function input(): Promise<ReportInput> {
  return {
    ...data,
    age: await loadBreakdownCube("age_group"),
    bond: await loadBreakdownCube("aggressor_bond"),
    forms: await loadFormsCube(),
  };
}

describe("slugify", () => {
  it("lowercases, strips accents and joins with hyphens", () => {
    expect(slugify("Áncash, Ñuñoa 2025")).toBe("ancash-nunoa-2025");
    expect(slugify("  Todo el país  ")).toBe("todo-el-pais");
  });
});

describe("buildReportModel", () => {
  it("shows the same KPI values as the panel", async () => {
    const selection: Selection = { ...all, year: 2025, department: "Cusco" };
    const model = buildReportModel(await input(), selection, now);
    const view = buildDashboardView(data, selection);
    const [cases, rate, change, severe] = model.kpis;
    expect(model.kpis.map((k) => k.label)).toEqual([
      "Casos atendidos",
      "Casos por 100,000 mujeres",
      "Variación anual",
      "Con riesgo severo",
    ]);
    expect(cases?.value).toBe(formatInteger(view.cases));
    expect(cases?.value).toBe("9,190");
    expect(rate?.value).toBe(formatRate(view.rate?.rate ?? 0));
    expect(rate?.context).toBe(`Nacional: ${formatRate(view.rate?.nationalRate ?? 0)}`);
    expect(change?.value).toBe(formatChange(view.comparison?.change ?? 0));
    expect(change?.context).toMatch(/^Frente a 2024, ene.*dic\.$/);
    expect(severe?.value).toBe(formatPercent(view.severeShare ?? 0));
    expect(model.insights).toEqual(view.insights);
  });

  it("falls back to dashes and hints without a year", async () => {
    const model = buildReportModel(await input(), all, now);
    expect(model.kpis[1]).toMatchObject({ value: "—", context: "Elige un año para ver la tasa." });
    expect(model.kpis[2]).toMatchObject({ value: "—", context: "Elige un año para comparar." });
    expect(model.comparisonMonths).toBeUndefined();
    expect(model.kpis[0]?.value).toBe("798,329");
  });

  it("names the file after the scope and the generation date", async () => {
    const cusco = buildReportModel(await input(), { ...all, year: 2025, department: "Cusco" }, now);
    expect(cusco.fileName).toBe("cem-violencia-cusco-2025-2026-12-20.pdf");
    expect(cusco.scope).toBe("Cusco, 2025");
    const country = buildReportModel(await input(), all, now);
    expect(country.fileName).toBe("cem-violencia-todo-el-pais-2020-2025-2026-12-20.pdf");
  });

  it("lists filters, breakdowns, the compared months and sources", async () => {
    const model = buildReportModel(await input(), { ...all, year: 2025, risk: "Severo" }, now);
    expect(model.filters).toEqual([
      { label: "Año", value: "2025" },
      { label: "Departamento", value: "Todos" },
      { label: "Tipo de violencia", value: "Todos" },
      { label: "Nivel de riesgo", value: "Severo" },
    ]);
    expect(model.breakdowns.map((b) => b.title)).toEqual([
      "Grupo de edad",
      "Vínculo con la persona agresora",
      "Formas de agresión más frecuentes",
    ]);
    const forms = model.breakdowns[2];
    expect(forms?.rows.length).toBeLessThanOrEqual(10);
    expect(forms?.note).toMatch(/no suman 100%/);
    const age = model.breakdowns[0];
    const total = age?.rows.reduce((s, r) => s + r.cases, 0);
    expect(total).toBe(buildDashboardView(data, { ...all, year: 2025, risk: "Severo" }).cases);
    expect(model.comparisonMonths).toMatch(/2024 y 2025/);
    expect(model.caveat).toMatch(/casos atendidos/);
    expect(model.helpline).toMatch(/100/);
    expect(model.sources.length).toBeGreaterThan(1);
    expect(model.generatedAt).toBe("20 de diciembre de 2026");
  });

  it("describes the map legend with the same breaks the panel uses", async () => {
    const model = buildReportModel(await input(), { ...all, year: 2025 }, now);
    expect(model.map.caption).toMatch(/Año 2025/);
    expect(model.map.legend).toHaveLength(5);
  });
});
