import { describe, expect, it } from "vitest";
import { loadManifest } from "@/data/artifacts";
import { missingMonthBands } from "./monthBands";

const utc = (year: number, month: number) => new Date(Date.UTC(year, month - 1, 1));

describe("missingMonthBands", () => {
  it("shades each run of months without records, up to where data resumes", () => {
    const bands = missingMonthBands({ "2020": [1, 2, 3, 7, 8, 9, 10, 11, 12], "2021": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    expect(bands).toEqual([{ from: utc(2020, 4), to: utc(2020, 7), label: "Sin registro" }]);
  });

  it("joins a run that crosses the end of a year", () => {
    const bands = missingMonthBands({ "2020": [1, 2, 3, 4, 5, 6, 7, 8, 9], "2021": [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    expect(bands).toEqual([{ from: utc(2020, 10), to: utc(2021, 3), label: "Sin registro" }]);
  });

  it("returns nothing when every month has data", () => {
    expect(missingMonthBands({ "2021": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] })).toEqual([]);
  });

  it("reads the real manifest: only the gap of 2020", () => {
    const bands = missingMonthBands(loadManifest().months_by_year);
    expect(bands).toHaveLength(1);
    expect(bands[0]?.from).toEqual(utc(2020, 4));
    expect(bands[0]?.to).toEqual(utc(2020, 7));
  });
});
