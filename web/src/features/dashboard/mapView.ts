import type { Cube, DepartmentRates, Manifest, Population } from "@/data/schemas";
import { previousYear, selectionRate, type Selection } from "@/domain";
import { departmentChanges, rateLevel, type RateLevel } from "@/domain/semaphore";
import { formatRate } from "@/lib/format";
// Own module path: the domain barrel is owned by another change.
import {
  completeYears,
  departmentProfile,
  departmentRates,
  mapBreaks,
  mapYear,
  type DepartmentProfile,
  type DepartmentRateRow,
} from "@/domain/map";

export interface MapData {
  cubeBase: Cube;
  population: Population;
  manifest: Manifest;
  published: DepartmentRates;
}

export interface MapView {
  year: number;
  usesLatestYear: boolean;
  rows: DepartmentRateRow[];
  values: Record<string, number>;
  breaks: number[];
  profile: DepartmentProfile | null;
  nationalRate: number | null;
  levels: Record<string, RateLevel>;
  /** Years and common months behind the change column; null for the first year. */
  comparison: { earlier: number; later: number; months: number[] } | null;
  top: (DepartmentRateRow & { level: RateLevel; change: number | null })[];
}

export const TOP_DEPARTMENTS = 10;

// Breaks depend only on type and risk, so they are cached across year and department changes.
const breaksCache = new WeakMap<Cube, Map<string, number[]>>();

function cachedBreaks({ cubeBase, population, manifest }: MapData, selection: Selection) {
  const key = `${selection.violenceType ?? ""}|${selection.risk ?? ""}`;
  let byKey = breaksCache.get(cubeBase);
  if (!byKey) breaksCache.set(cubeBase, (byKey = new Map()));
  let breaks = byKey.get(key);
  if (!breaks) {
    breaks = mapBreaks(cubeBase, population, selection, completeYears(manifest.months_by_year));
    byKey.set(key, breaks);
  }
  return breaks;
}

export function buildMapView(data: MapData, selection: Selection): MapView {
  const years = Object.keys(data.manifest.months_by_year).map(Number);
  const year = mapYear(selection, years);
  const rows = departmentRates(data.cubeBase, data.population, selection, year).sort((a, b) => b.rate - a.rate);
  const nationalRate = selectionRate(data.cubeBase, data.population, { ...selection, year, department: null })?.rate ?? null;
  const levels: Record<string, RateLevel> = Object.fromEntries(
    rows.map((r) => [r.department, nationalRate === null ? "media" : rateLevel(r, nationalRate)]),
  );
  const earlier = previousYear(year, years);
  const changes =
    earlier === null
      ? null
      : departmentChanges(data.cubeBase, data.population, selection, earlier, year, data.manifest.months_by_year);
  return {
    nationalRate,
    levels,
    comparison: earlier === null || !changes ? null : { earlier, later: year, months: changes.months },
    top: rows.slice(0, TOP_DEPARTMENTS).map((r) => ({
      ...r,
      level: levels[r.department] ?? "media",
      change: changes?.changes[r.department] ?? null,
    })),
    year,
    usesLatestYear: selection.year === null,
    rows,
    values: Object.fromEntries(rows.map((r) => [r.department, r.rate])),
    breaks: cachedBreaks(data, selection),
    profile: selection.department
      ? departmentProfile(data.cubeBase, data.population, selection, year, selection.department, data.published)
      : null,
  };
}

const ratio = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatRatio = (value: number) => ratio.format(value);

export function profileSentence(profile: DepartmentProfile): string {
  const comparison = profile.ratio === null ? "" : `, ${formatRatio(profile.ratio)} veces la tasa nacional`;
  return `${profile.department} registra ${formatRate(profile.rate)} casos por 100,000 mujeres${comparison}; ocupa el puesto ${profile.rank} de ${profile.total}.`;
}

export function describeMapScope(year: number, usesLatestYear: boolean, selection: Selection): string {
  const when = usesLatestYear ? `Año ${year} (último año disponible).` : `Año ${year}.`;
  const filters = [
    selection.violenceType && `violencia ${selection.violenceType.toLocaleLowerCase("es")}`,
    selection.risk && `riesgo ${selection.risk.toLocaleLowerCase("es")}`,
  ].filter((part): part is string => Boolean(part));
  if (filters.length === 0) return `${when} Todos los tipos de violencia y niveles de riesgo.`;
  const text = filters.join(", ");
  return `${when} ${text.charAt(0).toLocaleUpperCase("es")}${text.slice(1)}.`;
}

// How the traffic-light levels are assigned, stated next to the map.
export function levelRule(nationalRate: number | null): string {
  if (nationalRate === null) return "";
  return `Tasa alta: 20% o más por encima de la tasa nacional (${formatRate(nationalRate)}) y con su intervalo de confianza también por encima; tasa baja: 20% o más por debajo; tasa media: el resto. Con menos de 20 casos la tasa no se clasifica.`;
}
