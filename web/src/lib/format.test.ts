import { describe, expect, it } from "vitest";
import { formatChange, formatInteger, formatMonthRange, formatPercent, formatPeriod, formatPerThousand, formatRate } from "./format";

describe("formatInteger", () => {
  it("groups thousands as used in Peru", () => {
    expect(formatInteger(798329)).toBe("798,329");
    expect(formatInteger(92)).toBe("92");
  });
});

describe("formatPeriod", () => {
  it("spans the first and last month with data", () => {
    const months = { "2021": [1, 2, 12], "2020": [3, 7, 9] };
    expect(formatPeriod(months)).toBe("mar 2020 – dic 2021");
  });

  it("rejects an empty calendar", () => {
    expect(() => formatPeriod({})).toThrow();
  });
});

describe("formatMonthRange", () => {
  it("joins contiguous runs and closes with 'y'", () => {
    expect(formatMonthRange([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe("ene–dic");
    expect(formatMonthRange([1, 2, 3, 7, 8, 9, 10, 11, 12])).toBe("ene–mar y jul–dic");
    expect(formatMonthRange([5])).toBe("may");
    expect(formatMonthRange([1, 3, 5, 6])).toBe("ene, mar y may–jun");
  });
  it("sorts and de-duplicates its input", () => {
    expect(formatMonthRange([3, 1, 2, 2])).toBe("ene–mar");
  });
});

describe("formatPercent, formatRate and formatChange", () => {
  it("formats shares with the requested digits", () => {
    expect(formatPercent(0.28)).toBe("28%");
    expect(formatPercent(0.0316, 1)).toBe("3.2%");
  });
  it("formats rates with one decimal", () => {
    expect(formatRate(818.33)).toBe("818.3");
    expect(formatRate(1234.56)).toBe("1,234.6");
  });
  it("signs changes explicitly with a real minus", () => {
    expect(formatChange(0.032)).toBe("+3.2%");
    expect(formatChange(-0.015)).toBe("\u22121.5%");
    expect(formatChange(0)).toBe("0.0%");
  });
});

describe("formatPerThousand", () => {
  it("restates a rate per 100,000 women as women per 1,000", () => {
    expect(formatPerThousand(818.33)).toBe("8.2 de cada 1,000 mujeres");
    expect(formatPerThousand(1613.3)).toBe("16.1 de cada 1,000 mujeres");
  });
  it("never says zero for a small positive rate", () => {
    expect(formatPerThousand(4)).toBe("menos de 0.1 de cada 1,000 mujeres");
  });
});
