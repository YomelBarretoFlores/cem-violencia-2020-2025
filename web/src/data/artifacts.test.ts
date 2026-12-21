import { describe, expect, it } from "vitest";
import {
  BREAKDOWN_ARTIFACTS,
  loadBreakdownCube,
  loadCubeBase,
  loadDepartmentRates,
  loadFormsCube,
  loadManifest,
  loadMethodology,
  loadPopulation,
} from "./artifacts";
import { UNKNOWN } from "./constants";
import { ArtifactError, parseArtifact } from "./parse";
import qualityJson from "./generated/methodology_quality.json";
import statsJson from "./generated/methodology_stats.json";
import modelsJson from "./generated/methodology_models.json";
import { cubeSchema, methodologySchemas } from "./schemas";

const sumCases = (rows: readonly (readonly number[])[]) =>
  rows.reduce((total, row) => total + (row.at(-1) ?? 0), 0);

describe("generated artifacts", () => {
  const manifest = loadManifest();

  it("lists every breakdown cube the site loads", () => {
    for (const name of BREAKDOWN_ARTIFACTS) {
      expect(manifest.artifacts).toContain(`cube_${name}`);
    }
  });

  it("base and breakdown cubes add up to the total number of cases", async () => {
    expect(sumCases(loadCubeBase().rows)).toBe(manifest.total_cases);
    for (const name of BREAKDOWN_ARTIFACTS) {
      const cube = await loadBreakdownCube(name);
      expect(sumCases(cube.rows), name).toBe(manifest.total_cases);
    }
  });

  it("forms cube counts cases with each form, so it exceeds the total", async () => {
    const forms = await loadFormsCube();
    expect(forms.note).toBe("cases_with_form");
    expect(sumCases(forms.rows)).toBeGreaterThan(manifest.total_cases);
  });

  it("uses the same departments in cubes, population and rates", () => {
    const cubeDepartments = (loadCubeBase().values.department ?? []).filter((d) => d !== UNKNOWN);
    const population = new Set(loadPopulation().rows.map((r) => r.department));
    const rates = new Set(loadDepartmentRates().rows.map((r) => r.department));
    expect(cubeDepartments).toHaveLength(25);
    expect(new Set(cubeDepartments)).toEqual(population);
    expect(rates).toEqual(population);
  });

  it("reports 2020 as the only partial year", () => {
    expect(manifest.months_by_year["2020"]).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
    expect(loadDepartmentRates().partial_years).toEqual([2020]);
  });

  it("loads every methodology report", async () => {
    for (const name of ["quality", "cleaning", "stats", "models"] as const) {
      await expect(loadMethodology(name)).resolves.toBeTypeOf("object");
    }
  });
});

describe("cube schema", () => {
  const valid = {
    dimensions: ["year", "risk_level"],
    values: { year: [2020, 2021], risk_level: ["Leve", "Severo"] },
    rows: [
      [0, 1, 10],
      [1, 0, 3],
    ],
  };

  it("accepts a well formed cube", () => {
    expect(parseArtifact("cube_test", cubeSchema, valid).rows).toHaveLength(2);
  });

  it.each([
    ["a code outside its dimension", [[0, 2, 1]]],
    ["a row with the wrong length", [[0, 1]]],
    ["non-integer cases", [[0, 1, 1.5]]],
    ["zero cases", [[0, 1, 0]]],
  ])("rejects %s", (_label, rows) => {
    expect(() => parseArtifact("cube_test", cubeSchema, { ...valid, rows })).toThrow(ArtifactError);
  });

  it("rejects a dimension without values", () => {
    const broken = { ...valid, dimensions: ["year", "month"] };
    expect(() => parseArtifact("cube_test", cubeSchema, broken)).toThrow(/cube_test/);
  });
});

describe("methodology schemas", () => {
  it("parse the real reports and expose the narrowed parts", () => {
    const quality = parseArtifact("quality", methodologySchemas.quality, qualityJson);
    expect(quality.sentinels_by_year.length).toBeGreaterThan(0);
    const stats = parseArtifact("stats", methodologySchemas.stats, statsJson);
    expect(stats.chi_square.length).toBeGreaterThan(0);
    const models = parseArtifact("models", methodologySchemas.models, modelsJson);
    expect(models.limitations.length).toBeGreaterThan(0);
  });

  it.each([
    ["a negative row count", "quality", { ...qualityJson, rows: -1 }],
    ["a missing duplicates block", "quality", { ...qualityJson, duplicates: undefined }],
    ["an out-of-range p-value", "stats", { ...statsJson, risk_by_year: { ...statsJson.risk_by_year, p_value: 3 } }],
    ["a missing model in the test set", "models", { ...modelsJson, test: { knn: modelsJson.test.knn } }],
    ["an unknown effect label", "stats", { ...statsJson, ordinal: [{ ...statsJson.ordinal[0], effect: "huge" }] }],
  ] as const)("rejects %s", (_label, name, sample) => {
    expect(() => parseArtifact(`methodology_${name}`, methodologySchemas[name], sample)).toThrow(ArtifactError);
  });
});
