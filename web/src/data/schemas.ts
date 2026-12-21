import { z } from "zod";

const positiveInt = z.number().int().positive();
const year = z.number().int().min(2000).max(2100);
const month = z.number().int().min(1).max(12);

export const cubeSchema = z
  .object({
    dimensions: z.array(z.string()).min(1),
    values: z.record(z.string(), z.array(z.union([z.string(), z.number()])).min(1)),
    rows: z.array(z.array(z.number().int())),
    note: z.string().optional(),
  })
  .superRefine((cube, ctx) => {
    const sizes: number[] = [];
    for (const dimension of cube.dimensions) {
      const values = cube.values[dimension];
      if (!values) {
        ctx.addIssue({ code: "custom", message: `No values for dimension "${dimension}"`, path: ["values"] });
        return;
      }
      sizes.push(values.length);
    }
    const width = sizes.length + 1;
    // Report only the first bad row: one is enough to reject a generated file.
    const badIndex = cube.rows.findIndex(
      (row) =>
        row.length !== width ||
        (row.at(-1) ?? 0) <= 0 ||
        sizes.some((size, i) => (row[i] ?? -1) < 0 || (row[i] ?? size) >= size),
    );
    if (badIndex >= 0) {
      ctx.addIssue({
        code: "custom",
        message: `Row ${badIndex} must hold ${sizes.length} valid codes and positive cases`,
        path: ["rows", badIndex],
      });
    }
  });
export type Cube = z.infer<typeof cubeSchema>;

export const manifestSchema = z.object({
  total_cases: positiveInt,
  months_by_year: z.record(z.string().regex(/^\d{4}$/), z.array(month).min(1)),
  artifacts: z.array(z.string()).min(1),
});
export type Manifest = z.infer<typeof manifestSchema>;

export const populationSchema = z.object({
  rows: z.array(z.object({ department: z.string(), year, women: positiveInt })).min(1),
});
export type Population = z.infer<typeof populationSchema>;

export const departmentRatesSchema = z.object({
  excluded_unknown_department_cases: z.number().int().nonnegative(),
  partial_years: z.array(year),
  rows: z
    .array(
      z
        .object({
          department: z.string(),
          year,
          cases: z.number().int().nonnegative(),
          women: positiveInt,
          rate: z.number().nonnegative(),
          ci_low: z.number().nonnegative(),
          ci_high: z.number().nonnegative(),
          national_rate: z.number().positive(),
          ratio_to_national: z.number().nonnegative(),
        })
        .refine((r) => r.ci_low <= r.rate && r.rate <= r.ci_high, "rate must lie inside its interval"),
    )
    .min(1),
});
export type DepartmentRates = z.infer<typeof departmentRatesSchema>;

const count = z.number().int().nonnegative();
const share = z.number().min(0).max(1);
const categoryCount = z.object({ value: z.string().nullable(), count });
const effect = z.enum(["negligible", "small", "medium", "large"]);

const qualitySchema = z.looseObject({
  rows: positiveInt,
  columns: z.array(z.string()).min(1),
  date_range: z.tuple([z.string(), z.string()]),
  months_by_year: z.record(z.string().regex(/^\d{4}$/), z.array(month).min(1)),
  null_counts: z.record(z.string(), count),
  sentinels_by_year: z.array(z.object({ column: z.string(), sentinel: z.string(), year, count: positiveInt })),
  constant_columns: z.array(z.string()),
  duplicates: z.object({ rows: count, groups: count }),
  case_variants: z.record(z.string(), z.array(z.tuple([z.string(), z.string()]))),
  consistency: z.object({
    date_year_mismatch: count,
    date_month_mismatch: count,
    age_group_mismatch: count,
    age_zero: count,
    age_100_plus: count,
  }),
  crosstabs: z.object({
    prior_complaint_x_prior_protection: z.array(
      z.object({ prior_complaint: z.string(), prior_protection: z.string(), count }),
    ),
    femicide_attempt_x_risk_level: z.array(
      z.object({ femicide_attempt: z.string(), risk_level: z.string(), count }),
    ),
  }),
  categories: z.record(z.string(), z.array(categoryCount)),
});

const cleaningSchema = z.looseObject({
  rows_before: positiveInt,
  rows_after: positiveInt,
  cases_before: positiveInt,
  cases_after: positiveInt,
  dropped_columns: z.array(z.string()),
  changed_values: z.record(z.string(), count),
  categories: z.record(z.string(), z.array(categoryCount)),
});

const chiSquareTest = z.looseObject({
  row: z.string(),
  col: z.string(),
  n: positiveInt,
  statistic: z.number().nonnegative(),
  dof: positiveInt,
  p_value: share,
  p_adjusted: share,
  cramers_v: share,
  df_star: positiveInt,
  effect,
  excluded_cases: count.optional(),
  assumptions: z.object({
    expected_frequencies: z.object({ min_expected: z.number().nonnegative(), share_below_5: share, passes: z.boolean() }),
  }),
  residuals: z.object({
    critical_z: z.number().positive(),
    cells: z
      .array(
        z.object({
          row: z.string(),
          col: z.string(),
          observed: count,
          expected: z.number().nonnegative(),
          residual: z.number(),
          significant: z.boolean(),
        }),
      )
      .min(1),
  }),
});

const countModel = z.looseObject({
  years: z.array(year).min(2),
  months: z.array(month).min(1),
  reference_year: year,
  model: z.string(),
  converged: z.boolean(),
  observations: positiveInt,
  alpha: z.number().nonnegative(),
  assumptions: z.object({
    dispersion: z.object({ value: z.number().positive(), threshold: z.number().positive(), passes: z.boolean() }),
    residuals_by_year: z.array(z.object({ year, mean_abs_pearson: z.number().nonnegative() })).min(1),
  }),
  totals: z.array(z.object({ year, cases: positiveInt })).min(2),
  rate_ratios: z
    .array(z.object({ year, irr: z.number().positive(), ci_low: z.number().positive(), ci_high: z.number().positive(), p_value: share }))
    .min(1),
});

const statsSchema = z.looseObject({
  alpha: z.number(),
  n: positiveInt,
  chi_square: z.array(chiSquareTest).min(1),
  chi_square_new_cases: z.array(chiSquareTest).min(1),
  age_by_risk: z.looseObject({
    n: positiveInt,
    chosen_test: z.string(),
    p_adjusted: share,
    groups: z.array(
      z.object({ group: z.string(), n: positiveInt, mean: z.number(), sd: z.number(), median: z.number(), q1: z.number(), q3: z.number() }),
    ),
    assumptions: z.object({
      normality: z.record(
        z.string(),
        z.looseObject({ skewness: z.number(), excess_kurtosis: z.number(), substantial_non_normality: z.boolean() }),
      ),
      homogeneity: z.looseObject({ brown_forsythe_p_value: share, variance_ratio: z.number().positive(), passes: z.boolean() }),
    }),
    primary: z.looseObject({ statistic: z.number(), p_value: share, eta_squared: z.number().optional() }),
    kruskal: z.looseObject({ statistic: z.number(), epsilon_squared: z.number(), effect }),
    posthoc: z.array(z.object({ pair: z.tuple([z.string(), z.string()]), p_adjusted: share })).min(1),
  }),
  ordinal: z
    .array(
      z.looseObject({
        x: z.string(),
        y: z.string(),
        n: positiveInt,
        excluded_cases: count,
        tau_b: z.number().min(-1).max(1),
        r_equivalent: z.number().min(-1).max(1),
        p_adjusted: share,
        effect,
      }),
    )
    .min(1),
  risk_by_year: chiSquareTest,
  yearly_counts: countModel,
  yearly_counts_all_years: countModel,
});

const classMetrics = z.object({ precision: share, recall: share, f1: share, support: positiveInt });
const testResult = z.looseObject({
  macro_f1: share,
  balanced_accuracy: share,
  quadratic_weighted_kappa: z.number(),
  log_loss: z.number().nonnegative(),
  n_test: positiveInt,
  per_class: z.object({ Leve: classMetrics, Moderado: classMetrics, Severo: classMetrics }),
  confusion_matrix: z.object({
    labels: z.array(z.string()).length(3),
    matrix: z.array(z.array(count).length(3)).length(3),
  }),
});
const tuningResult = z.looseObject({
  search: z.string(),
  scoring: z.string(),
  n_candidates: positiveInt,
  best_params: z.record(z.string(), z.union([z.string(), z.number()])),
  cv_macro_f1_mean: share,
  cv_macro_f1_std: z.number().nonnegative(),
  class_weight: z.string(),
  preprocessing: z.string(),
});
const comparison = z.object({
  bootstrap: z.looseObject({
    n_bootstrap: positiveInt,
    observed_difference: z.number(),
    ci_low: z.number(),
    ci_high: z.number(),
    excludes_zero: z.boolean(),
  }),
  nadeau_bengio: z.looseObject({ k: positiveInt, mean_difference: z.number(), t_statistic: z.number(), p_value: share }),
});
const importance = z.array(z.object({ feature: z.string(), importance_mean: z.number(), importance_std: z.number() })).min(1);
const classShare = z.object({ rows: positiveInt, share });

const modelsSchema = z.looseObject({
  config: z.looseObject({
    n_splits: positiveInt,
    sample_size: positiveInt,
    n_bootstrap: positiveInt,
    seed: z.number().int(),
    knn_grid: z.record(z.string(), z.array(z.union([z.string(), z.number()]))),
    logistic_grid: z.record(z.string(), z.array(z.number())),
    forest_iterations: positiveInt,
    boosting_iterations: positiveInt,
    learning_curve_sizes: z.array(positiveInt),
    permutation_rows: positiveInt,
    permutation_repeats: positiveInt,
  }),
  data: z.looseObject({
    window: z.object({ start: positiveInt, end: positiveInt, test_year: year }),
    target: z.string(),
    window_rows: positiveInt,
    development_rows: positiveInt,
    test_rows: positiveInt,
    tuning_sample_rows: positiveInt,
    class_shares: z.object({
      development: z.object({ Leve: classShare, Moderado: classShare, Severo: classShare }),
      test: z.object({ Leve: classShare, Moderado: classShare, Severo: classShare }),
    }),
  }),
  features: z.looseObject({
    used: z.array(z.string()).min(1),
    excluded: z.array(z.object({ column: z.string(), reason: z.string() })),
    bond_vs_detail: z.looseObject({ cramers_v: share }),
  }),
  missing_data: z.looseObject({
    imputation: z.string(),
    rows: positiveInt,
    rows_with_any_sentinel: count,
    share_rows_with_any_sentinel: share,
  }),
  tuning: z.object({
    knn: tuningResult,
    random_forest: tuningResult,
    logistic_regression: tuningResult,
    hist_gradient_boosting: tuningResult,
  }),
  assumptions: z.looseObject({
    logistic_age_linearity: z.looseObject({
      gain_macro_f1: z.number(),
      practical_gain: z.number(),
      linear_adequate: z.boolean(),
      nadeau_bengio_macro_f1: z.looseObject({ p_value: share }),
    }),
    predictor_association: z.looseObject({
      max_cramers_v: share,
      top_pairs: z.array(z.object({ a: z.string(), b: z.string(), cramers_v: share, effect })).min(1),
    }),
    knn_learning_curve: z.looseObject({
      points: z.array(z.object({ n: positiveInt, macro_f1_mean: share, macro_f1_std: z.number().nonnegative() })).min(2),
      gain_last_step: z.number(),
      practical_gain: z.number(),
      sample_sufficient: z.boolean(),
    }),
    overfitting: z.object({
      random_forest: z.object({ train_macro_f1: share, cv_macro_f1: share, gap: z.number() }),
      hist_gradient_boosting: z.object({ train_macro_f1: share, cv_macro_f1: share, gap: z.number() }),
    }),
  }),
  test: z.object({
    knn: testResult,
    random_forest: testResult,
    logistic_regression: testResult,
    hist_gradient_boosting: testResult,
    dummy_most_frequent: testResult,
    dummy_stratified: testResult,
  }),
  comparisons_vs_knn: z.object({
    random_forest: comparison,
    logistic_regression: comparison,
    hist_gradient_boosting: comparison,
  }),
  interpretation: z.looseObject({
    permutation_importance: z.looseObject({
      rows: positiveInt,
      repeats: positiveInt,
      models: z.object({
        knn: importance,
        random_forest: importance,
        logistic_regression: importance,
        hist_gradient_boosting: importance,
      }),
    }),
    logistic_odds_ratios: z.looseObject({
      age_sd_years: z.number().positive(),
      note: z.string(),
      contrasts: z.record(z.string(), z.array(z.object({ feature: z.string(), odds_ratio: z.number().positive() })).min(1)),
    }),
  }),
  limitations: z.array(z.string()).min(1),
});

// Each methodology page renders only these parts; extra keys are tolerated, missing or malformed ones fail the build.
export const methodologySchemas = {
  quality: qualitySchema,
  cleaning: cleaningSchema,
  stats: statsSchema,
  models: modelsSchema,
} as const;
export type MethodologyName = keyof typeof methodologySchemas;
export type MethodologyQuality = z.infer<typeof qualitySchema>;
export type MethodologyCleaning = z.infer<typeof cleaningSchema>;
export type MethodologyStats = z.infer<typeof statsSchema>;
export type MethodologyModels = z.infer<typeof modelsSchema>;
export type ChiSquareTest = z.infer<typeof chiSquareTest>;
export type CountModel = z.infer<typeof countModel>;
export type EffectLabel = z.infer<typeof effect>;
