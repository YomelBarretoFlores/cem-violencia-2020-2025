import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAP_SEQUENTIAL, RISK_COLORS, SURFACE, VIOLENCE_TYPE_COLORS } from "./palette";
import { loadCubeBase } from "@/data/artifacts";
import { RISK_LEVELS } from "@/data/constants";

const css = readFileSync(new URL("./global.css", import.meta.url), "utf8").toLowerCase();

describe("palette", () => {
  it("mirrors every chart color in the CSS tokens", () => {
    const colors = [SURFACE, ...Object.values(VIOLENCE_TYPE_COLORS), ...Object.values(RISK_COLORS), ...MAP_SEQUENTIAL];
    for (const color of colors) expect(css, color).toContain(color.toLowerCase());
  });

  it("covers every violence type and risk level in the data", () => {
    const { values } = loadCubeBase();
    expect(Object.keys(VIOLENCE_TYPE_COLORS).sort()).toEqual([...(values.violence_type ?? [])].sort());
    expect(Object.keys(RISK_COLORS)).toEqual([...RISK_LEVELS]);
    expect(values.risk_level).toEqual([...RISK_LEVELS]);
  });

  it("uses five sequential classes for the map", () => {
    expect(MAP_SEQUENTIAL).toHaveLength(5);
  });
});
