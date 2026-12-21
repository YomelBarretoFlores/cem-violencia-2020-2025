import type { RiskLevel } from "@/data/constants";
import type { Cube, Manifest, Population } from "@/data/schemas";
import {
  aggregateBy,
  buildInsights,
  compareYears,
  filterRows,
  monthlySeries,
  previousYear,
  selectionFilters,
  selectionRate,
  severeShare,
  sumCases,
  topValue,
  type Selection,
} from "@/domain";
// Own module path: the domain barrel is owned by another change.
import { departmentRates, mapYear } from "@/domain/map";

export interface DashboardData {
  cubeBase: Cube;
  population: Population;
  manifest: Manifest;
}

export function scopeLabel(selection: Selection, years: readonly number[]) {
  const parts: string[] = [];
  if (selection.violenceType) parts.push(`de violencia ${selection.violenceType.toLocaleLowerCase("es")}`);
  if (selection.risk) parts.push(`con riesgo ${selection.risk.toLocaleLowerCase("es")}`);
  parts.push(
    selection.year === null ? `entre ${years[0]} y ${years.at(-1)}` : `en ${selection.year}`,
  );
  parts.push(selection.department ? `en ${selection.department}` : "en todo el país");
  return parts.join(" ");
}

export function buildDashboardView({ cubeBase, population, manifest }: DashboardData, selection: Selection) {
  const years = Object.keys(manifest.months_by_year).map(Number).sort((a, b) => a - b);
  const cases = sumCases(filterRows(cubeBase, selectionFilters(selection)));

  const ownRate = selectionRate(cubeBase, population, selection);
  const nationalRate =
    ownRate && selection.department ? selectionRate(cubeBase, population, { ...selection, department: null }) : null;
  const rate = ownRate && { ...ownRate, nationalRate: nationalRate?.rate };

  const before = selection.year === null ? null : previousYear(selection.year, years);
  const comparison =
    selection.year !== null && before !== null
      ? compareYears(cubeBase, selection, before, selection.year, manifest.months_by_year)
      : null;

  const typeRows = filterRows(cubeBase, selectionFilters(selection, { ignore: ["violenceType"] }));
  const byType = aggregateBy(cubeBase, typeRows, "violence_type");
  const top = selection.violenceType ? null : topValue(byType);
  const typeTotal = sumCases(typeRows);
  const topViolenceType = top && typeTotal > 0 ? { value: String(top.value), share: top.cases / typeTotal } : null;

  const severe = severeShare(cubeBase, selection);

  // Same scope as the map: it ignores the department filter and falls back to the latest year.
  const topYear = mapYear(selection, years);
  const ranked = departmentRates(cubeBase, population, selection, topYear).sort((a, b) => b.rate - a.rate);
  const topDepartments = ranked.slice(0, 3).map((r) => ({ department: r.department, rate: r.rate, year: topYear }));
  const topDepartment = topDepartments[0] ?? null;

  // Partial years would look like drops, so the yearly series only uses complete years.
  const yearly = years
    .filter((year) => (manifest.months_by_year[year] ?? []).length === 12)
    .map((year) => ({
      year,
      rate: selectionRate(cubeBase, population, { ...selection, year })?.rate ?? null,
      severeShare: severeShare(cubeBase, { ...selection, year }),
    }));

  // Composition keeps the type and risk filters so it always matches the cases shown above.
  const filters = selectionFilters(selection);
  const typeByRisk = (cubeBase.values.violence_type ?? []).map((type) => {
    const rows = filterRows(cubeBase, { ...filters, violence_type: selection.violenceType ?? type });
    const risks = selection.violenceType && selection.violenceType !== type ? [] : rows;
    return {
      label: String(type),
      values: Object.fromEntries(
        aggregateBy(cubeBase, risks, "risk_level").map(({ value, cases: n }) => [String(value), n]),
      ) as Record<RiskLevel, number>,
    };
  });

  return {
    cases,
    rate,
    comparison,
    severeShare: severe,
    topDepartment,
    topDepartments,
    yearly,
    topViolenceType,
    trend: monthlySeries(cubeBase, selection, manifest.months_by_year),
    typeByRisk,
    insights: buildInsights({
      scopeLabel: scopeLabel(selection, years),
      cases,
      comparison,
      severeShare: severe,
      topViolenceType,
      rate,
    }),
  };
}
export type DashboardView = ReturnType<typeof buildDashboardView>;
