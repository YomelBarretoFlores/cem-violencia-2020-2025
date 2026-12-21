import type { ChiSquareTest, CountModel, MethodologyStats } from "@/data/schemas";
import { formatPercent } from "@/lib/format";
import type { AssumptionRow } from "./assumptions";
import { formatDecimal } from "./format";
import { labelOf } from "./labels";

// Mirrors CRAMERS_V_THRESHOLDS in analysis/src/cem/stats.py (Cohen 1988, scaled by df*).
const SCALES: Record<number, { small: number; medium: number; large: number }> = {
  1: { small: 0.1, medium: 0.3, large: 0.5 },
  2: { small: 0.07, medium: 0.21, large: 0.35 },
  3: { small: 0.06, medium: 0.17, large: 0.29 },
};
export const effectScale = (dfStar: number) => SCALES[dfStar] ?? { small: 0.05, medium: 0.15, large: 0.25 };

// Criteria below mirror the constants in analysis/src/cem/stats.py.
export const CRITERIA = { maxSkew: 2, maxKurtosis: 7, maxVarianceRatio: 2 } as const;

const pairLabel = (t: { row: string; col: string }) => `${labelOf(t.row)} × ${labelOf(t.col).toLowerCase()}`;

export function chiSquareRows(stats: MethodologyStats) {
  return [...stats.chi_square]
    .sort((a, b) => b.cramers_v - a.cramers_v)
    .map((t) => ({
      variable: t.row,
      label: labelOf(t.row),
      n: t.n,
      chi2: t.statistic,
      dof: t.dof,
      dfStar: t.df_star,
      v: t.cramers_v,
      effect: t.effect,
      pAdjusted: t.p_adjusted,
      minExpected: t.assumptions.expected_frequencies.min_expected,
      excluded: t.excluded_cases ?? 0,
    }));
}

export const strongestResiduals = (test: ChiSquareTest, count: number) =>
  [...test.residuals.cells].sort((a, b) => Math.abs(b.residual) - Math.abs(a.residual)).slice(0, count);

export function chiSquareAssumptions(stats: MethodologyStats): AssumptionRow[] {
  const rows: AssumptionRow[] = stats.chi_square.map((t) => {
    const e = t.assumptions.expected_frequencies;
    return {
      scope: pairLabel(t),
      assumption: "Frecuencias esperadas",
      criterion: "Ninguna menor que 1 y como máximo 20 % por debajo de 5 (regla de Cochran)",
      observed: `Mínima ${formatDecimal(e.min_expected, 1)}; ${formatPercent(e.share_below_5)} de celdas bajo 5`,
      passes: e.passes,
    };
  });
  rows.push({
    scope: "Todas las pruebas",
    assumption: "Independencia entre filas",
    criterion: "Cada fila corresponde a una persona distinta",
    observed: "La base no tiene identificador de persona: una mujer puede figurar más de una vez",
    passes: null,
  });
  return rows;
}

export function ageAssumptions(stats: MethodologyStats): AssumptionRow[] {
  const { normality, homogeneity } = stats.age_by_risk.assumptions;
  const rows: AssumptionRow[] = Object.entries(normality).map(([group, n]) => ({
    scope: `Edad, riesgo ${group.toLowerCase()}`,
    assumption: "Normalidad aproximada",
    criterion: `|asimetría| ≤ ${CRITERIA.maxSkew} y |curtosis excesiva| ≤ ${CRITERIA.maxKurtosis} (Kim, 2013; n grande)`,
    observed: `Asimetría ${formatDecimal(n.skewness, 2)}; curtosis ${formatDecimal(n.excess_kurtosis, 2)}`,
    passes: !n.substantial_non_normality,
  }));
  rows.push({
    scope: "Edad por nivel de riesgo",
    assumption: "Varianzas parecidas",
    criterion: `Razón entre varianza mayor y menor < ${CRITERIA.maxVarianceRatio}`,
    observed: `Razón ${formatDecimal(homogeneity.variance_ratio, 2)}`,
    passes: homogeneity.passes,
  });
  return rows;
}

export const ageGroupRows = (stats: MethodologyStats) => stats.age_by_risk.groups;

export const ordinalRows = (stats: MethodologyStats) =>
  stats.ordinal.map((o) => ({
    variable: labelOf(o.x),
    n: o.n,
    excluded: o.excluded_cases,
    tau: o.tau_b,
    r: o.r_equivalent,
    effect: o.effect,
    pAdjusted: o.p_adjusted,
  }));

export function yearlyCountRows(model: CountModel) {
  const reference = {
    year: model.reference_year,
    cases: model.totals.find((t) => t.year === model.reference_year)?.cases ?? 0,
    irr: 1,
    low: null as number | null,
    high: null as number | null,
    p: null as number | null,
    reference: true,
  };
  const others = model.rate_ratios.map((r) => ({
    year: r.year,
    cases: model.totals.find((t) => t.year === r.year)?.cases ?? 0,
    irr: r.irr,
    low: r.ci_low as number | null,
    high: r.ci_high as number | null,
    p: r.p_value as number | null,
    reference: false,
  }));
  return [reference, ...others].sort((a, b) => a.year - b.year);
}

export function yearlyAssumptions(model: CountModel): AssumptionRow[] {
  const d = model.assumptions.dispersion;
  const residuals = model.assumptions.residuals_by_year;
  return [
    {
      scope: `Casos por mes, ${model.years[0]}–${model.years.at(-1)}`,
      assumption: "Dispersión de Poisson (varianza ≈ media)",
      criterion: `Dispersión ≤ ${formatDecimal(d.threshold, 1)}`,
      observed: formatDecimal(d.value, 1),
      passes: d.passes,
    },
    {
      scope: `Casos por mes, ${model.years[0]}–${model.years.at(-1)}`,
      assumption: "Estacionalidad común a todos los años",
      criterion: "Ningún año con residuos mucho mayores que el resto (revisión descriptiva)",
      observed: residuals.map((r) => `${r.year}: ${formatDecimal(r.mean_abs_pearson, 1)}`).join(" · "),
      passes: null,
      unknownLabel: "Revisión descriptiva",
    },
  ];
}
