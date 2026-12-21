import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest } from "../data/artifacts";
import { lowMonths, missingMonths } from "./gaps";
import { defaultSelection, selectionDomain } from "./selection";
import { monthlySeries, type MonthlyPoint } from "./trend";

const manifest = loadManifest();
const national = monthlySeries(
  loadCubeBase(),
  { ...defaultSelection(selectionDomain(loadCubeBase())), year: null },
  manifest.months_by_year,
);

describe("missingMonths", () => {
  it("lists, per year, the months without data (real data: April-June 2020)", () => {
    const missing = missingMonths(manifest.months_by_year);
    expect(missing["2020"]).toEqual([4, 5, 6]);
    expect(missing["2021"]).toEqual([]);
  });

  it("returns months in ascending order for unsorted input", () => {
    expect(missingMonths({ "2022": [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })).toEqual({ "2022": [11] });
  });
});

describe("lowMonths", () => {
  it("flags July-September 2020 nationally, computed from the series", () => {
    const low = lowMonths(national).filter((p) => p.year === 2020);
    expect(low.map((p) => p.month)).toEqual(expect.arrayContaining([7, 8, 9]));
    expect(low.every((p) => p.cases < p.reference)).toBe(true);
  });

  it("does not flag months of complete years", () => {
    expect(lowMonths(national).filter((p) => p.year >= 2021)).toEqual([]);
  });

  it("compares against the median of the same calendar month in complete years", () => {
    const year = (y: number, cases: number): MonthlyPoint[] =>
      Array.from({ length: 12 }, (_, i) => ({ year: y, month: i + 1, cases }));
    const series = [...year(2021, 100), ...year(2022, 120), ...year(2023, 200), { year: 2024, month: 1, cases: 59 }, { year: 2024, month: 2, cases: 61 }];
    const low = lowMonths(series, 0.5);
    // median of 100, 120, 200 is 120; 0.5 x 120 = 60
    expect(low).toEqual([{ year: 2024, month: 1, cases: 59, reference: 120 }]);
  });

  it("returns nothing when there is no complete year to compare with", () => {
    expect(lowMonths([{ year: 2020, month: 1, cases: 1 }])).toEqual([]);
  });

  it("ignores months without data", () => {
    const series: MonthlyPoint[] = [
      ...Array.from({ length: 12 }, (_, i) => ({ year: 2021, month: i + 1, cases: 100 })),
      { year: 2022, month: 1, cases: null },
    ];
    expect(lowMonths(series)).toEqual([]);
  });
});
