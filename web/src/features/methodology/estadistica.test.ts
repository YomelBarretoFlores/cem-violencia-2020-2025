import { describe, expect, it } from "vitest";
import {
  ageAssumptions,
  ageGroupRows,
  chiSquareAssumptions,
  chiSquareRows,
  effectScale,
  ordinalRows,
  strongestResiduals,
  yearlyAssumptions,
  yearlyCountRows,
} from "./estadistica";
import { loadStats } from "./load";

const stats = loadStats();

describe("chiSquareRows", () => {
  const rows = chiSquareRows(stats);

  it("sorts the tests by effect size, strongest first", () => {
    expect(rows.map((r) => r.variable)).toEqual(
      [...stats.chi_square].sort((a, b) => b.cramers_v - a.cramers_v).map((t) => t.row),
    );
    expect(rows[0]).toMatchObject({ variable: "violence_type", effect: "small", n: 798329 });
    expect(rows[0]?.v).toBeCloseTo(0.19454, 4);
  });

  it("counts the cases left out of each test", () => {
    expect(rows.find((r) => r.variable === "disability")?.excluded).toBe(166630);
    expect(rows.find((r) => r.variable === "department")?.excluded).toBe(92);
  });
});

describe("effectScale", () => {
  it("gives Cohen thresholds adjusted by df*", () => {
    expect(effectScale(1)).toEqual({ small: 0.1, medium: 0.3, large: 0.5 });
    expect(effectScale(2)).toEqual({ small: 0.07, medium: 0.21, large: 0.35 });
    expect(effectScale(7)).toEqual({ small: 0.05, medium: 0.15, large: 0.25 });
  });

  it("agrees with the label the pipeline gave to every test", () => {
    for (const t of [...stats.chi_square, ...stats.chi_square_new_cases, stats.risk_by_year]) {
      const s = effectScale(t.df_star);
      const label = t.cramers_v >= s.large ? "large" : t.cramers_v >= s.medium ? "medium" : t.cramers_v >= s.small ? "small" : "negligible";
      expect(label, t.row).toBe(t.effect);
    }
  });
});

describe("strongestResiduals", () => {
  it("returns the cells farthest from independence, with observed and expected counts", () => {
    const test = stats.chi_square.find((t) => t.row === "violence_type");
    if (!test) throw new Error("fixture");
    const cells = strongestResiduals(test, 3);
    expect(cells).toHaveLength(3);
    expect(cells[0]).toMatchObject({ row: "Psicológica", col: "Leve", observed: 103466 });
    const sizes = cells.map((c) => Math.abs(c.residual));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
  });
});

describe("assumption rows", () => {
  it("chi-square rows flag the expected-count rule per test", () => {
    const rows = chiSquareAssumptions(stats);
    expect(rows).toHaveLength(stats.chi_square.length + 1);
    expect(rows.slice(0, -1).every((r) => r.passes)).toBe(true);
    expect(rows.at(-1)?.passes).toBeNull();
    expect(rows[0]?.scope).toBe("Tipo de violencia × nivel de riesgo");
  });

  it("age rows cover normality per group, equal variances and the test chosen", () => {
    const rows = ageAssumptions(stats);
    expect(rows).toHaveLength(Object.keys(stats.age_by_risk.assumptions.normality).length + 1);
    expect(rows.at(-1)?.observed).toContain("1.21");
    expect(rows.every((r) => r.passes)).toBe(true);
  });

  it("yearly count rows fail the Poisson dispersion criterion in both models", () => {
    expect(yearlyAssumptions(stats.yearly_counts).find((r) => r.assumption.startsWith("Dispersión"))?.passes).toBe(false);
    expect(yearlyAssumptions(stats.yearly_counts_all_years).find((r) => r.assumption.startsWith("Dispersión"))?.passes).toBe(false);
  });
});

describe("ageGroupRows", () => {
  it("summarises age by risk level", () => {
    const rows = ageGroupRows(stats);
    expect(rows.map((r) => r.group)).toEqual(["Leve", "Moderado", "Severo"]);
    expect(rows[2]?.median).toBe(26);
  });
});

describe("ordinalRows", () => {
  it("reports tau-b with its sign and effect", () => {
    const rows = ordinalRows(stats);
    expect(rows.map((r) => r.variable)).toEqual(["Nivel educativo", "Edad"]);
    expect(rows[1]?.tau).toBeCloseTo(-0.05003, 4);
  });
});

describe("yearlyCountRows", () => {
  it("starts from the reference year with ratio 1 and lists the others with their intervals", () => {
    const rows = yearlyCountRows(stats.yearly_counts);
    expect(rows[0]).toMatchObject({ year: 2021, cases: 140833, irr: 1, reference: true });
    const y2022 = rows.find((r) => r.year === 2022);
    expect(y2022?.irr).toBeCloseTo(0.94735, 4);
    expect(y2022?.low).toBeLessThan(y2022?.irr ?? 0);
    expect(rows).toHaveLength(stats.yearly_counts.years.length);
  });
});
