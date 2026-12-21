import { describe, expect, it } from "vitest";
import { classify, jenksBreaks, roundBreaks } from "./jenks";

describe("jenksBreaks", () => {
  it("splits clear clusters at the gaps", () => {
    const values = [1, 2, 3, 20, 21, 22, 100, 101, 102];
    expect(jenksBreaks(values, 3)).toEqual([1, 3, 22, 102]);
  });

  it("returns classes + 1 boundaries from min to max whatever the input order", () => {
    const breaks = jenksBreaks([9, 1, 5, 3, 7, 11, 2, 8], 4);
    expect(breaks).toHaveLength(5);
    expect(breaks[0]).toBe(1);
    expect(breaks.at(-1)).toBe(11);
    expect([...breaks].sort((a, b) => a - b)).toEqual(breaks);
  });

  it("pads with the maximum when there are fewer distinct values than classes", () => {
    expect(jenksBreaks([4, 4, 9], 5)).toEqual([4, 4, 9, 9, 9, 9]);
  });

  it("handles a single value", () => {
    expect(jenksBreaks([7, 7], 3)).toEqual([7, 7, 7, 7]);
  });

  it("rejects empty input", () => {
    expect(() => jenksBreaks([], 5)).toThrow();
  });
});

describe("roundBreaks", () => {
  it("rounds inner breaks to two significant figures and widens the ends to integers", () => {
    expect(roundBreaks([12.4, 487.2, 1613.4, 3041.9])).toEqual([12, 490, 1600, 3042]);
  });

  it("keeps the breaks monotone", () => {
    const rounded = roundBreaks([10.2, 10.4, 10.6, 99.1]);
    expect([...rounded].sort((a, b) => a - b)).toEqual(rounded);
  });

  it("floors the minimum and ceils the maximum", () => {
    expect(roundBreaks([5.9, 8, 10.1])).toEqual([5, 8, 11]);
  });
});

describe("classify", () => {
  const breaks = [0, 10, 20, 30];
  it("puts each value in its class, boundaries going to the lower class", () => {
    expect(classify(0, breaks)).toBe(0);
    expect(classify(10, breaks)).toBe(0);
    expect(classify(10.1, breaks)).toBe(1);
    expect(classify(30, breaks)).toBe(2);
  });
  it("clamps values outside the range", () => {
    expect(classify(-5, breaks)).toBe(0);
    expect(classify(99, breaks)).toBe(2);
  });
});
