import { formatPercent } from "@/lib/format";
import type { MethodologyModels, MethodologyQuality } from "@/data/schemas";
import type { AssumptionRow } from "./assumptions";
import { formatDecimal } from "./format";
import { labelOf } from "./labels";

type TestKey = keyof MethodologyModels["test"];
type TunedKey = keyof MethodologyModels["tuning"];

const MODEL_LABEL: Record<TestKey, string> = {
  knn: "KNN",
  random_forest: "Random Forest",
  logistic_regression: "Regresión logística",
  hist_gradient_boosting: "Gradient Boosting (HGB)",
  dummy_most_frequent: "Línea base: clase más frecuente",
  dummy_stratified: "Línea base: al azar estratificado",
};
export const modelLabel = (key: TestKey) => MODEL_LABEL[key];
const TEST_ORDER = Object.keys(MODEL_LABEL) as TestKey[];
const TUNED_ORDER: TunedKey[] = ["knn", "random_forest", "logistic_regression", "hist_gradient_boosting"];
// Mirrors the pipeline's reading of "gap between train and validation": a report convention, not a pipeline output.
export const OVERFIT_GAP = 0.1;

export const metricRows = (models: MethodologyModels) =>
  TEST_ORDER.map((key) => {
    const t = models.test[key];
    return {
      key,
      model: MODEL_LABEL[key],
      macroF1: t.macro_f1,
      balancedAccuracy: t.balanced_accuracy,
      recallSevero: t.per_class.Severo.recall,
      kappa: t.quadratic_weighted_kappa,
      logLoss: t.log_loss,
    };
  });

export const knnComparisonRows = (models: MethodologyModels) =>
  (["random_forest", "logistic_regression", "hist_gradient_boosting"] as const).map((key) => {
    const c = models.comparisons_vs_knn[key];
    return {
      model: MODEL_LABEL[key],
      difference: c.bootstrap.observed_difference,
      low: c.bootstrap.ci_low,
      high: c.bootstrap.ci_high,
      excludesZero: c.bootstrap.excludes_zero,
      cvDifference: c.nadeau_bengio.mean_difference,
      t: c.nadeau_bengio.t_statistic,
      p: c.nadeau_bengio.p_value,
    };
  });

const PARAM_LABEL: Record<string, string> = {
  n_neighbors: "Vecinos (k)",
  weights: "Ponderación de vecinos",
  metric: "Distancia",
  forms: "Formas de agresión como",
  n_estimators: "Árboles",
  min_samples_leaf: "Mínimo de casos por hoja",
  max_features: "Variables por división",
  max_depth: "Profundidad máxima",
  alpha: "Penalización ridge (α)",
  max_leaf_nodes: "Máximo de hojas",
  learning_rate: "Tasa de aprendizaje",
  l2_regularization: "Regularización L2",
};
const PARAM_VALUE: Record<string, string> = {
  uniform: "uniforme",
  distance: "distancia",
  euclidean: "Euclidiana",
  manhattan: "Manhattan",
  multi_hot: "una columna 0/1 por forma",
  category_counts: "conteo por categoría de forma",
};

export function bestParamRows(models: MethodologyModels, key: TunedKey) {
  return Object.entries(models.tuning[key].best_params).map(([name, value]) => {
    const param = name.replace(/^(model|prep)__/, "");
    const text = typeof value === "number" ? (Number.isInteger(value) ? String(value) : formatDecimal(value, 2)) : (PARAM_VALUE[value] ?? value);
    return { param: PARAM_LABEL[param] ?? param, value: text };
  });
}

const PREPROCESSING: Record<TunedKey, string> = {
  knn: "Variables categóricas en one-hot (niveles raros agrupados); edad estandarizada; formas de agresión como 0/1 o conteos. Ajustado dentro de cada partición de entrenamiento.",
  random_forest: "Códigos enteros para categorías y mes; nivel educativo ordenado; edad sin transformar; formas en 0/1; niveles no vistos como faltantes.",
  logistic_regression: "Igual que KNN. El nivel educativo va en one-hot para no suponer espaciado igual entre niveles.",
  hist_gradient_boosting: "Mismos códigos que el bosque, con las variables nominales declaradas categóricas.",
};

export const tuningRows = (models: MethodologyModels) =>
  TUNED_ORDER.map((key) => {
    const t = models.tuning[key];
    return {
      key,
      model: MODEL_LABEL[key],
      search: t.search,
      candidates: t.n_candidates,
      cvMean: t.cv_macro_f1_mean,
      cvStd: t.cv_macro_f1_std,
      classWeight: t.class_weight.startsWith("none") ? "sin pesos (KNN no los admite)" : t.class_weight === "balanced" ? "balanceado" : t.class_weight,
      preprocessing: PREPROCESSING[key],
    };
  });

export function learningCurveRows(models: MethodologyModels) {
  const points = models.assumptions.knn_learning_curve.points;
  return points.map((p, i) => ({
    n: p.n,
    macroF1: p.macro_f1_mean,
    std: p.macro_f1_std,
    gain: i === 0 ? null : p.macro_f1_mean - (points[i - 1]?.macro_f1_mean ?? 0),
  }));
}

export const importanceRows = (models: MethodologyModels, key: TunedKey, top: number) =>
  [...models.interpretation.permutation_importance.models[key]]
    .sort((a, b) => b.importance_mean - a.importance_mean)
    .slice(0, top)
    .map((r) => ({ feature: labelOf(r.feature), mean: r.importance_mean, std: r.importance_std }));

export function confusionRows(models: MethodologyModels, key: TestKey) {
  const { labels, matrix } = models.test[key].confusion_matrix;
  return matrix.map((row, i) => {
    const total = row.reduce((a, b) => a + b, 0);
    return {
      actual: labels[i] ?? "",
      predictedLeve: row[0] ?? 0,
      predictedModerado: row[1] ?? 0,
      predictedSevero: row[2] ?? 0,
      total,
      recall: (row[i] ?? 0) / total,
    };
  });
}

export function modelAssumptionRows(models: MethodologyModels): AssumptionRow[] {
  const { logistic_age_linearity: lin, predictor_association: assoc, knn_learning_curve: curve, overfitting } = models.assumptions;
  const lastN = curve.points.at(-1)?.n ?? 0;
  const top = assoc.top_pairs[0];
  const shares = models.data.class_shares.development;
  const gap = (g: number, train: number, cv: number): Pick<AssumptionRow, "criterion" | "observed" | "passes"> => ({
    criterion: `Brecha entre macro-F1 de entrenamiento y validación ≤ ${formatDecimal(OVERFIT_GAP, 2)}`,
    observed: `Entrenamiento ${formatDecimal(train, 3)}; validación ${formatDecimal(cv, 3)}; brecha ${formatDecimal(g, 3)}`,
    passes: g <= OVERFIT_GAP,
  });
  return [
    {
      scope: MODEL_LABEL.logistic_regression,
      assumption: "Edad lineal en el log-odds",
      criterion: `Un spline mejora el macro-F1 menos de ${formatDecimal(lin.practical_gain, 3)}`,
      observed: `Ganancia ${formatDecimal(lin.gain_macro_f1, 4)} (Nadeau–Bengio p = ${formatDecimal(lin.nadeau_bengio_macro_f1.p_value, 3)})`,
      passes: lin.linear_adequate,
    },
    {
      scope: MODEL_LABEL.logistic_regression,
      assumption: "Predictores no redundantes",
      criterion: "Ningún par de predictores casi idénticos",
      observed: top
        ? `V máx. = ${formatDecimal(assoc.max_cramers_v, 4)} (${labelOf(top.a)} × ${labelOf(top.b).toLowerCase()}); la penalización ridge mantiene los coeficientes identificables`
        : `V máx. = ${formatDecimal(assoc.max_cramers_v, 4)}`,
      passes: assoc.max_cramers_v < 0.9,
    },
    {
      scope: MODEL_LABEL.knn,
      assumption: "Muestra suficiente (curva de aprendizaje estable)",
      criterion: `Última ganancia < ${formatDecimal(curve.practical_gain, 3)} de macro-F1`,
      observed: `+${formatDecimal(curve.gain_last_step, 4)} al llegar a ${lastN.toLocaleString("es-PE")} filas`,
      passes: curve.sample_sufficient,
    },
    { scope: MODEL_LABEL.random_forest, assumption: "Sin sobreajuste marcado", ...gap(overfitting.random_forest.gap, overfitting.random_forest.train_macro_f1, overfitting.random_forest.cv_macro_f1) },
    { scope: MODEL_LABEL.hist_gradient_boosting, assumption: "Sin sobreajuste marcado", ...gap(overfitting.hist_gradient_boosting.gap, overfitting.hist_gradient_boosting.train_macro_f1, overfitting.hist_gradient_boosting.cv_macro_f1) },
    {
      scope: "Todos los modelos",
      assumption: "Clases desbalanceadas",
      criterion: "Métricas que no premian acertar solo la clase mayoritaria (macro-F1, exactitud balanceada)",
      observed: (["Leve", "Moderado", "Severo"] as const).map((k) => `${k} ${formatPercent(shares[k].share, 1)}`).join(" · "),
      passes: true,
    },
    {
      scope: "Todos los modelos",
      assumption: "Independencia entre filas",
      criterion: "Una misma mujer no está en entrenamiento y validación a la vez",
      observed: "Sin identificador de persona: no se puede comprobar",
      passes: null,
    },
  ];
}

const EXCLUSION_REASON: Record<string, (q: MethodologyQuality) => string> = {
  femicide_attempt: (q) => {
    const rows = q.crosstabs.femicide_attempt_x_risk_level.filter((r) => r.femicide_attempt === "Sí");
    const total = rows.reduce((n, r) => n + r.count, 0);
    const severe = rows.find((r) => r.risk_level === "Severo")?.count ?? 0;
    return `Fuga de información: ${formatPercent(severe / total)} de los «Sí» son riesgo severo, así que repite la variable que se quiere predecir.`;
  },
  violence_modality: () => "Incluye la categoría de tentativa de feminicidio y solo se recoge desde fines de 2023.",
  age_group: () => "Redundante: es la edad agrupada, y la edad ya es una variable.",
  aggressor_bond_detail: () => "Anidada en el vínculo con el agresor: no añade ninguna partición nueva.",
  intake_date: () => "Es un identificador de fecha; su información ya está en año y mes.",
  year: () => "Se excluye para no aprender efectos de período que no se pueden extrapolar al año de prueba.",
  cases: () => "Constante: una fila es un caso, no aporta información.",
};

export const exclusionRows = (models: MethodologyModels, quality: MethodologyQuality) =>
  models.features.excluded.map((e) => {
    const reason = EXCLUSION_REASON[e.column];
    if (!reason) throw new Error(`Undocumented model exclusion "${e.column}": add it to the methodology pages`);
    return { column: e.column, label: labelOf(e.column), reason: reason(quality) };
  });
