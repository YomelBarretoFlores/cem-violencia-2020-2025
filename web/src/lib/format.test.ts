import { describe, expect, it } from "vitest";
import { formatInteger, formatPeriod } from "./format";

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
