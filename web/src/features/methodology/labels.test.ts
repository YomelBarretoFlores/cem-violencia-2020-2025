import { describe, expect, it } from "vitest";
import { labelOf } from "./labels";
import { loadModels, loadQuality } from "./load";
import { EFFECT_LABEL, formatDecimal, formatPValue } from "./format";

describe("labelOf", () => {
  it("has a Spanish label for every column of the raw table and every model feature", () => {
    const columns = [...loadQuality().columns, ...loadModels().features.used];
    for (const column of columns) expect(labelOf(column), column).not.toBe(column);
  });

  it("throws on an unknown column so a new one cannot show up unlabelled", () => {
    expect(() => labelOf("mystery")).toThrow(/mystery/);
  });
});

describe("formatters", () => {
  it("follows the site locale (es-PE decimal point)", () => {
    expect(formatDecimal(0.19454, 3)).toBe("0.195");
  });

  it("never prints a p-value of exactly zero", () => {
    expect(formatPValue(0)).toBe("< 0.001");
    expect(formatPValue(0.0004)).toBe("< 0.001");
    expect(formatPValue(0.0356)).toBe("0.036");
  });

  it("translates every effect label", () => {
    expect(EFFECT_LABEL).toEqual({ negligible: "despreciable", small: "pequeño", medium: "mediano", large: "grande" });
  });
});
