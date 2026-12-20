import { geoArea } from "d3-geo";
import { describe, expect, it } from "vitest";
import { loadPopulation } from "./artifacts";
import { loadDepartmentShapes } from "./geo";

describe("Peru departments geometry", () => {
  const shapes = loadDepartmentShapes();

  it("has one shape per CEM department, Lima merged and Callao kept", () => {
    const names = shapes.features.map((f) => f.properties.name);
    const departments = new Set(loadPopulation().rows.map((r) => r.department));
    expect(names).toHaveLength(25);
    expect(new Set(names)).toEqual(departments);
    expect(names).not.toContain("Lima Province");
  });

  // d3-geo reads rings by winding order: a reversed ring would cover the whole sphere.
  it("keeps every department drawable and correctly wound", () => {
    const peruSteradians = 0.04;
    for (const feature of shapes.features) {
      const area = geoArea(feature);
      expect(area, feature.properties.name).toBeGreaterThan(0);
      expect(area, feature.properties.name).toBeLessThan(peruSteradians);
    }
  });
});
