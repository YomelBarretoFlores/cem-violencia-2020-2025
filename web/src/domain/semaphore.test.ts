import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { departmentChanges, LOW_CASES, poissonInterval, rateLevel } from "./semaphore";
import type { Selection } from "./selection";

const cube = loadCubeBase();
const population = loadPopulation();
const manifest = loadManifest();
const published = loadDepartmentRates().rows;
const all: Selection = { year: null, department: null, violenceType: null, risk: null };

describe("poissonInterval", () => {
  it("matches the exact intervals published by the pipeline", () => {
    for (const row of published.filter((r) => r.year === 2025)) {
      const { low, high } = poissonInterval(row.cases);
      expect((low / row.women) * 1e5).toBeCloseTo(row.ci_low, 0);
      expect((high / row.women) * 1e5).toBeCloseTo(row.ci_high, 0);
    }
  });
});

describe("rateLevel", () => {
  const women = 100_000;
  it("is high only when the rate is at least 20% above the national rate and its interval stays above", () => {
    expect(rateLevel({ cases: 1300, women }, 1000)).toBe("alta");
    expect(rateLevel({ cases: 1150, women }, 1000)).toBe("media");
  });
  it("is low only when at least 20% below with its interval below", () => {
    expect(rateLevel({ cases: 700, women }, 1000)).toBe("baja");
    expect(rateLevel({ cases: 850, women }, 1000)).toBe("media");
  });
  it("stays medium when few cases make a large gap uncertain", () => {
    expect(rateLevel({ cases: 25, women: 2000 }, 1000)).toBe("media");
  });
  it(`marks fewer than ${LOW_CASES} cases as too few to classify`, () => {
    expect(rateLevel({ cases: LOW_CASES - 1, women: 100 }, 1000)).toBe("pocos");
    expect(rateLevel({ cases: LOW_CASES, women: 100 }, 1000)).toBe("alta");
  });
});

describe("departmentChanges", () => {
  it("compares full years with the published rates", () => {
    const { months, changes } = departmentChanges(cube, population, all, 2024, 2025, manifest.months_by_year);
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const rate = (year: number) => published.find((r) => r.year === year && r.department === "Cusco")?.rate ?? NaN;
    expect(changes.Cusco).toBeCloseTo(rate(2025) / rate(2024) - 1, 9);
  });

  it("uses only the months both years have", () => {
    const { months, changes } = departmentChanges(cube, population, all, 2020, 2021, manifest.months_by_year);
    expect(months).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
    const full = departmentChanges(cube, population, all, 2020, 2021, { 2020: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 2021: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    expect(changes.Cusco).not.toBeCloseTo(full.changes.Cusco ?? NaN, 3);
  });

  it("keeps the type filter and gives no change when the earlier year has no cases", () => {
    const sexual = departmentChanges(cube, population, { ...all, violenceType: "Sexual" }, 2024, 2025, manifest.months_by_year);
    const total = departmentChanges(cube, population, all, 2024, 2025, manifest.months_by_year);
    expect(sexual.changes.Lima).not.toBeCloseTo(total.changes.Lima ?? NaN, 4);
    expect(Object.values(sexual.changes).every((c) => c === null || Number.isFinite(c))).toBe(true);
  });
});
