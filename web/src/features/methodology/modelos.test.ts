import { describe, expect, it } from "vitest";
import { loadModels } from "./load";
import {
  bestParamRows,
  confusionRows,
  importanceRows,
  knnComparisonRows,
  learningCurveRows,
  metricRows,
  modelAssumptionRows,
  tuningRows,
} from "./modelos";

const models = loadModels();

describe("metricRows", () => {
  const rows = metricRows(models);

  it("lists the four models and the two baselines with test metrics", () => {
    expect(rows.map((r) => r.model)).toEqual([
      "KNN",
      "Random Forest",
      "Regresión logística",
      "Gradient Boosting (HGB)",
      "Línea base: clase más frecuente",
      "Línea base: al azar estratificado",
    ]);
    const knn = rows[0];
    expect(knn?.macroF1).toBeCloseTo(0.44229, 4);
    expect(knn?.recallSevero).toBeCloseTo(0.28502, 4);
    expect(knn?.kappa).toBeCloseTo(0.27119, 4);
    expect(knn?.logLoss).toBeCloseTo(2.6217, 3);
  });

  it("reads recall of the severe class from the per-class block", () => {
    expect(rows[3]?.recallSevero).toBe(models.test.hist_gradient_boosting.per_class.Severo.recall);
  });
});

describe("knnComparisonRows", () => {
  it("gives the bootstrap interval and the Nadeau-Bengio p-value for each rival", () => {
    const rows = knnComparisonRows(models);
    expect(rows.map((r) => r.model)).toEqual(["Random Forest", "Regresión logística", "Gradient Boosting (HGB)"]);
    for (const row of rows) {
      expect(row.low).toBeGreaterThan(0);
      expect(row.excludesZero).toBe(true);
    }
    expect(rows[2]?.difference).toBeCloseTo(0.06728, 4);
  });
});

describe("bestParamRows", () => {
  it("describes the best KNN configuration", () => {
    const rows = bestParamRows(models, "knn");
    expect(rows.map((r) => r.value)).toEqual(expect.arrayContaining(["15", "distancia", "Manhattan"]));
  });
});

describe("tuningRows", () => {
  it("covers the four tuned models with their CV score", () => {
    const rows = tuningRows(models);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ model: "KNN", candidates: 40 });
    expect(rows[0]?.cvMean).toBeCloseTo(0.45259, 4);
  });
});

describe("learningCurveRows", () => {
  it("lists each sample size and the gain over the previous one", () => {
    const rows = learningCurveRows(models);
    expect(rows[0]?.gain).toBeNull();
    expect(rows.at(-1)?.gain).toBeCloseTo(models.assumptions.knn_learning_curve.gain_last_step, 10);
  });
});

describe("importanceRows", () => {
  it("ranks features by permutation importance", () => {
    const rows = importanceRows(models, "hist_gradient_boosting", 3);
    expect(rows.map((r) => r.feature)).toEqual(["Formas de agresión", "Tipo de violencia", "Departamento"]);
  });
});

describe("confusionRows", () => {
  it("adds the recall of each true class", () => {
    const rows = confusionRows(models, "knn");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ actual: "Leve", predictedLeve: 7091 });
    expect(rows[0]?.recall).toBeCloseTo(7091 / 23722, 10);
  });
});

describe("modelAssumptionRows", () => {
  it("checks linearity, collinearity, KNN sample size, overfitting and class balance", () => {
    const rows = modelAssumptionRows(models);
    const byScope = (s: string) => rows.filter((r) => r.scope === s);
    expect(byScope("Regresión logística").length).toBeGreaterThanOrEqual(2);
    expect(byScope("KNN").some((r) => !r.passes)).toBe(true);
    expect(byScope("Random Forest").some((r) => !r.passes)).toBe(true);
    expect(byScope("Gradient Boosting (HGB)")[0]?.passes).toBe(true);
  });
});
