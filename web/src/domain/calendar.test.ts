import { describe, expect, it } from "vitest";
import { loadManifest } from "../data/artifacts";
import { commonMonths, previousYear } from "./calendar";

const months = { "2020": [1, 2, 3, 7, 8, 9, 10, 11, 12], "2021": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] };

describe("commonMonths", () => {
  it("intersects the months of every year, sorted", () => {
    expect(commonMonths(months, [2021, 2020])).toEqual([1, 2, 3, 7, 8, 9, 10, 11, 12]);
  });

  it("leaves out April-June when 2020 is compared on the real calendar", () => {
    const real = loadManifest().months_by_year;
    const common = commonMonths(real, [2020, 2025]);
    expect(common).not.toContain(4);
    expect(common).toHaveLength(9);
  });

  it("throws on a year without data", () => {
    expect(() => commonMonths(months, [2020, 2030])).toThrow(/2030/);
  });
});

describe("previousYear", () => {
  it("returns the preceding year in the list or null", () => {
    expect(previousYear(2021, [2020, 2021, 2022])).toBe(2020);
    expect(previousYear(2020, [2020, 2021])).toBeNull();
    expect(previousYear(2030, [2020, 2021])).toBeNull();
  });
});
