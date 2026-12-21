import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { selectionDomain, type Selection } from "@/domain";
import { departmentRates } from "@/domain/map";
import { buildDashboardView, scopeLabel } from "./viewModel";

const data = { cubeBase: loadCubeBase(), population: loadPopulation(), manifest: loadManifest() };
const domain = selectionDomain(data.cubeBase);
const all: Selection = { year: null, department: null, violenceType: null, risk: null };

describe("scopeLabel", () => {
  it("describes the whole country and period by default", () => {
    expect(scopeLabel(all, domain.years)).toBe("entre 2020 y 2025 en todo el país");
  });

  it("names every active filter in reading order", () => {
    const selection: Selection = { year: 2025, department: "Cusco", violenceType: "Física", risk: "Severo" };
    expect(scopeLabel(selection, domain.years)).toBe("de violencia física con riesgo severo en 2025 en Cusco");
  });
});

describe("buildDashboardView", () => {
  it("adds up every case when nothing is filtered, with no rate or comparison", () => {
    const view = buildDashboardView(data, all);
    expect(view.cases).toBe(data.manifest.total_cases);
    expect(view.rate).toBeNull();
    expect(view.comparison).toBeNull();
  });

  it("matches the published national rate and compares 2025 with 2024 on all months", () => {
    const view = buildDashboardView(data, { ...all, year: 2025 });
    const national = loadDepartmentRates().rows.find((r) => r.year === 2025)?.national_rate;
    expect(view.rate?.rate).toBeCloseTo(national ?? NaN, 9);
    expect(view.comparison?.months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("compares 2021 with 2020 only on the months 2020 has", () => {
    const view = buildDashboardView(data, { ...all, year: 2021 });
    expect(view.comparison?.months).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
  });

  it("adds the national rate as reference when a department is selected", () => {
    const view = buildDashboardView(data, { ...all, year: 2025, department: "Ayacucho" });
    expect(view.rate?.nationalRate).toBeGreaterThan(0);
    expect(view.rate?.rate).toBeGreaterThan(view.rate?.nationalRate ?? Infinity);
  });

  it("builds the type by risk composition that sums to the selected cases", () => {
    const view = buildDashboardView(data, { ...all, year: 2024 });
    const total = view.typeByRisk.reduce((s, c) => s + Object.values(c.values).reduce((a, b) => a + b, 0), 0);
    expect(total).toBe(view.cases);
    expect(view.insights.length).toBeGreaterThanOrEqual(2);
  });

  it("omits the most frequent type when a type is already filtered", () => {
    expect(buildDashboardView(data, { ...all, violenceType: "Sexual" }).topViolenceType).toBeNull();
  });
});

describe("topDepartment", () => {
  const expected = (selection: Selection, year: number) =>
    departmentRates(data.cubeBase, data.population, selection, year).sort((a, b) => b.rate - a.rate)[0];

  it("is the department with the highest rate of the latest year when no year is chosen", () => {
    const top = buildDashboardView(data, all).topDepartment;
    const best = expected(all, 2025);
    expect(top).toEqual({ department: best?.department, rate: best?.rate, year: 2025 });
  });

  it("follows the selected year and the type filter, and ignores the department filter", () => {
    const selection: Selection = { ...all, year: 2022, violenceType: "Física" };
    const best = expected(selection, 2022);
    expect(buildDashboardView(data, selection).topDepartment?.department).toBe(best?.department);
    expect(buildDashboardView(data, { ...selection, department: "Cusco" }).topDepartment).toEqual(
      buildDashboardView(data, selection).topDepartment,
    );
  });

  it("gives a yearly series over complete years only, ignoring the year filter", () => {
    const view = buildDashboardView(data, { ...all, year: 2025, department: "Cusco" });
    expect(view.yearly.map((p) => p.year)).toEqual([2021, 2022, 2023, 2024, 2025]);
    const last = view.yearly.at(-1);
    expect(last?.rate).toBeCloseTo(view.rate?.rate ?? NaN, 9);
    expect(last?.severeShare).toBeCloseTo(view.severeShare ?? NaN, 9);
  });

  it("lists the three departments with the highest rate", () => {
    const view = buildDashboardView(data, { ...all, year: 2025 });
    expect(view.topDepartments).toHaveLength(3);
    expect(view.topDepartments[0]?.department).toBe(view.topDepartment?.department);
    const rates = view.topDepartments.map((d) => d.rate);
    expect([...rates].sort((a, b) => b - a)).toEqual(rates);
  });
});
