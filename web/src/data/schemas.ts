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

// Top-level contract only; each methodology page narrows the parts it renders.
export const methodologySchemas = {
  quality: z.looseObject({ rows: positiveInt, columns: z.unknown(), null_counts: z.unknown(), duplicates: z.unknown() }),
  cleaning: z.looseObject({ rows_before: positiveInt, rows_after: positiveInt, dropped_columns: z.unknown() }),
  stats: z.looseObject({ alpha: z.number(), n: positiveInt, chi_square: z.unknown(), yearly_counts: z.unknown() }),
  models: z.looseObject({ test: z.unknown(), comparisons_vs_knn: z.unknown(), limitations: z.unknown() }),
} as const;
export type MethodologyName = keyof typeof methodologySchemas;
