import { describe, expect, it } from "vitest";
import { pdfSafe } from "./pdf";

describe("pdfSafe", () => {
  it("replaces glyphs missing from Helvetica WinAnsi and keeps Spanish letters", () => {
    expect(pdfSafe("ene–mar … −4,5%")).toBe("ene-mar ... -4,5%");
    expect(pdfSafe("Año Áncash ü ¿Qué?")).toBe("Año Áncash ü ¿Qué?");
  });
});
