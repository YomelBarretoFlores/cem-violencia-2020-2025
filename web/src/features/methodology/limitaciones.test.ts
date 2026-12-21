import { describe, expect, it } from "vitest";
import { loadCubeBase, loadDepartmentRates, loadManifest } from "@/data/artifacts";
import { dataLimitations, modelLimitations } from "./limitaciones";
import { loadCleaning, loadModels, loadQuality } from "./load";
import { exclusionRows } from "./modelos";

describe("modelLimitations", () => {
  it("translates every limitation the models report, in order", () => {
    expect(modelLimitations(loadModels())).toHaveLength(loadModels().limitations.length);
  });

  it("fails when the pipeline reports a limitation nobody translated", () => {
    const models = loadModels();
    expect(() => modelLimitations({ ...models, limitations: [...models.limitations, "new"] })).toThrow(/limitation/);
  });
});

describe("dataLimitations", () => {
  const items = dataLimitations({
    quality: loadQuality(),
    cleaning: loadCleaning(),
    models: loadModels(),
    manifest: loadManifest(),
    cube: loadCubeBase(),
    rates: loadDepartmentRates(),
  });

  it("builds sentences from the artifacts, with their numbers", () => {
    const text = items.map((i) => i.text).join("\n");
    expect(text).toContain("15,084");
    expect(text).toContain("92");
    expect(text).toContain("abr–jun");
    expect(text).toContain("jul–set");
  });
});

describe("exclusionRows", () => {
  it("documents every model exclusion and computes the leakage share", () => {
    const rows = exclusionRows(loadModels(), loadQuality());
    expect(rows).toHaveLength(loadModels().features.excluded.length);
    expect(rows.find((r) => r.column === "femicide_attempt")?.reason).toContain("88");
  });
});
