import { describe, expect, it } from "vitest";
import { loadCleaning, loadModels, loadQuality } from "./load";
import { categoryCountRows, droppedColumnRows, notCollectedSpan, recodingRows, unknownPolicy } from "./preparacion";

const quality = loadQuality();
const cleaning = loadCleaning();

describe("droppedColumnRows", () => {
  it("explains every dropped column", () => {
    const rows = droppedColumnRows(cleaning);
    expect(rows.map((r) => r.column)).toEqual(cleaning.dropped_columns);
    for (const row of rows) expect(row.reason.length).toBeGreaterThan(10);
  });

  it("fails loudly when the pipeline drops a column nobody documented", () => {
    expect(() => droppedColumnRows({ ...cleaning, dropped_columns: ["mystery"] })).toThrow(/mystery/);
  });
});

describe("recodingRows", () => {
  it("gives the rows touched by each recoding and their share", () => {
    const rows = recodingRows(cleaning);
    const protection = rows.find((r) => r.column === "prior_protection");
    expect(protection?.rows).toBe(160975);
    expect(protection?.share).toBeCloseTo(160975 / 798329, 10);
    expect(rows.map((r) => r.column).sort()).toEqual(Object.keys(cleaning.changed_values).sort());
  });

  it("fails loudly on an undocumented recoding", () => {
    expect(() => recodingRows({ ...cleaning, changed_values: { mystery: 1 } })).toThrow(/mystery/);
  });
});

describe("categoryCountRows", () => {
  it("shows the columns whose number of categories changed", () => {
    const rows = categoryCountRows(quality, cleaning);
    expect(rows.find((r) => r.column === "aggressor_bond")).toMatchObject({ before: 6, after: 3 });
    expect(rows.find((r) => r.column === "education_level")).toMatchObject({ before: 21, after: 12 });
    expect(rows.find((r) => r.column === "prior_protection")).toMatchObject({ before: 3, after: 4 });
    expect(rows.every((r) => r.before !== r.after)).toBe(true);
  });
});

describe("notCollectedSpan", () => {
  it("gives the years a variable was not collected", () => {
    expect(notCollectedSpan(quality, "violence_modality")).toEqual({ firstYear: 2020, lastYear: 2023, cases: 483081 });
  });

  it("returns null for a variable collected throughout", () => {
    expect(notCollectedSpan(quality, "department")).toBeNull();
  });
});

describe("unknownPolicy", () => {
  it("counts unknown departments and the model rows touched by any sentinel", () => {
    const policy = unknownPolicy(quality, loadModels());
    expect(policy.unknownDepartment).toBe(92);
    expect(policy.modelRowsWithSentinel).toBe(88);
    expect(policy.modelRows).toBe(631699);
    expect(policy.modelShare).toBeCloseTo(88 / 631699, 10);
  });
});
