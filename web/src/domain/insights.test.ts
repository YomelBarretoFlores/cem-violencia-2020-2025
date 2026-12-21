import { describe, expect, it } from "vitest";
import { buildInsights } from "./insights";

const comparison = (change: number | null) => ({
  months: [1, 2, 3, 7, 8, 9, 10, 11, 12],
  earlier: { year: 2024, cases: 100 },
  later: { year: 2025, cases: 103 },
  change,
});
const full = {
  scopeLabel: "en 2025 en todo el país",
  cases: 141808,
  comparison: comparison(0.032),
  severeShare: 0.28,
  topViolenceType: { value: "Psicológica", share: 0.55 },
  rate: { rate: 818.33, nationalRate: 800 },
};

describe("buildInsights", () => {
  it("builds neutral sentences from the figures it is given, at most four", () => {
    const sentences = buildInsights(full);
    expect(sentences).toHaveLength(4);
    expect(sentences[0]).toBe("Se atendieron 141,808 casos en 2025 en todo el país.");
    expect(sentences[1]).toBe("En los mismos meses (ene–mar y jul–dic), los casos de 2025 aumentaron 3.2% respecto de 2024.");
    expect(sentences[2]).toContain("818.3 casos por cada 100,000 mujeres");
    expect(sentences[2]).toContain("800.0");
    expect(sentences.join(" ")).not.toMatch(/prevalencia/i);
  });

  it("describes decreases and near-equal years", () => {
    expect(buildInsights({ ...full, comparison: comparison(-0.015) })[1]).toContain("de 2025 disminuyeron 1.5%");
    expect(buildInsights({ ...full, comparison: comparison(0.004) })[1]).toContain("se mantuvieron casi iguales");
  });

  it("includes severity and top type when there is room", () => {
    const sentences = buildInsights({ ...full, comparison: null, rate: null });
    expect(sentences).toContain("El 28% de los casos fue evaluado con riesgo severo.");
    expect(sentences).toContain("La violencia psicológica fue la más frecuente (55% de los casos).");
  });

  it("skips what it cannot compute", () => {
    const sentences = buildInsights({
      scopeLabel: "en Cusco en 2025",
      cases: 1,
      comparison: comparison(null),
      severeShare: null,
      topViolenceType: null,
      rate: null,
    });
    expect(sentences).toEqual(["Se atendió 1 caso en Cusco en 2025."]);
  });

  it("says so when there are no cases", () => {
    const sentences = buildInsights({ ...full, cases: 0 });
    expect(sentences).toEqual(["No hay casos registrados en 2025 en todo el país."]);
  });
});
