import { RISK_LEVELS, UNKNOWN, type RiskLevel } from "../data/constants";
import type { Cube } from "../data/schemas";

export type Selection = {
  year: number | null;
  department: string | null;
  violenceType: string | null;
  risk: RiskLevel | null;
};

export type SelectionDomain = {
  years: number[];
  departments: string[];
  violenceTypes: string[];
  risks: readonly RiskLevel[];
};

export function selectionDomain(cubeBase: Cube): SelectionDomain {
  const values = (dimension: string) => cubeBase.values[dimension] ?? [];
  return {
    years: values("year").map(Number).sort((a, b) => a - b),
    departments: values("department").map(String).filter((d) => d !== UNKNOWN),
    violenceTypes: values("violence_type").map(String),
    risks: RISK_LEVELS,
  };
}

export function defaultSelection(domain: SelectionDomain): Selection {
  return { year: domain.years.at(-1) ?? null, department: null, violenceType: null, risk: null };
}

const pick = <T extends string>(options: readonly T[], value: string | null): T | null =>
  options.find((option) => option === value) ?? null;

export function parseSelection(search: string, domain: SelectionDomain): Selection {
  const params = new URLSearchParams(search);
  const defaults = defaultSelection(domain);
  const rawYear = params.get("anio");
  let year = defaults.year;
  if (rawYear === "todos") year = null;
  else if (rawYear !== null) year = domain.years.find((y) => String(y) === rawYear) ?? defaults.year;
  return {
    year,
    department: pick(domain.departments, params.get("departamento")),
    violenceType: pick(domain.violenceTypes, params.get("tipo")),
    risk: pick(domain.risks, params.get("riesgo")),
  };
}

export function serializeSelection(selection: Selection, domain: SelectionDomain): string {
  const defaults = defaultSelection(domain);
  const params = new URLSearchParams();
  if (selection.year !== defaults.year) params.set("anio", selection.year === null ? "todos" : String(selection.year));
  if (selection.department !== null) params.set("departamento", selection.department);
  if (selection.violenceType !== null) params.set("tipo", selection.violenceType);
  if (selection.risk !== null) params.set("riesgo", selection.risk);
  const query = params.toString();
  return query ? `?${query}` : "";
}
