import type { RiskLevel } from "@/data/constants";
import type { Cube } from "@/data/schemas";
import { selectionDomain, type MonthsByYear, type SelectionDomain } from "@/domain";

export type ComparisonDomain = SelectionDomain & { completeYears: number[] };

export type ComparisonParams = {
  yearA: number;
  yearB: number;
  department: string | null;
  violenceType: string | null;
  risk: RiskLevel | null;
  departments: string[];
  year: number;
};

export const MAX_DEPARTMENTS = 3;
const DEFAULT_DEPARTMENTS = ["Ayacucho", "Lima", "Cusco"];

export function comparisonDomain(cubeBase: Cube, monthsByYear: MonthsByYear): ComparisonDomain {
  const domain = selectionDomain(cubeBase);
  return {
    ...domain,
    completeYears: domain.years.filter((year) => (monthsByYear[String(year)]?.length ?? 0) >= 12),
  };
}

export function defaultParams(domain: ComparisonDomain): ComparisonParams {
  const [yearA = 0, yearB = 0] = domain.years.slice(-2);
  return {
    yearA,
    yearB,
    department: null,
    violenceType: null,
    risk: null,
    departments: DEFAULT_DEPARTMENTS.filter((d) => domain.departments.includes(d)),
    year: domain.completeYears.at(-1) ?? yearB,
  };
}

const pick = <T extends string | number>(options: readonly T[], value: string | null): T | null =>
  options.find((option) => String(option) === value) ?? null;

export function parseParams(search: string, domain: ComparisonDomain): ComparisonParams {
  const params = new URLSearchParams(search);
  const defaults = defaultParams(domain);
  let yearA = pick(domain.years, params.get("a")) ?? defaults.yearA;
  let yearB = pick(domain.years, params.get("b")) ?? defaults.yearB;
  if (yearA === yearB) [yearA, yearB] = [defaults.yearA, defaults.yearB];
  const rawDepartments = params.get("deps");
  const departments =
    rawDepartments === null
      ? defaults.departments
      : [...new Set(rawDepartments.split(",").filter((d) => domain.departments.includes(d)))].slice(0, MAX_DEPARTMENTS);
  return {
    yearA,
    yearB,
    department: pick(domain.departments, params.get("departamento")),
    violenceType: pick(domain.violenceTypes, params.get("tipo")),
    risk: pick(domain.risks, params.get("riesgo")),
    departments,
    year: pick(domain.completeYears, params.get("anio")) ?? defaults.year,
  };
}

export function serializeParams(params: ComparisonParams, domain: ComparisonDomain): string {
  const defaults = defaultParams(domain);
  const query = new URLSearchParams();
  if (params.yearA !== defaults.yearA) query.set("a", String(params.yearA));
  if (params.yearB !== defaults.yearB) query.set("b", String(params.yearB));
  if (params.department !== null) query.set("departamento", params.department);
  if (params.violenceType !== null) query.set("tipo", params.violenceType);
  if (params.risk !== null) query.set("riesgo", params.risk);
  if (params.departments.join(",") !== defaults.departments.join(",")) query.set("deps", params.departments.join(","));
  if (params.year !== defaults.year) query.set("anio", String(params.year));
  const text = query.toString();
  return text ? `?${text}` : "";
}
