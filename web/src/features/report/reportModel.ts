import type { Cube } from "@/data/schemas";
import { aggregateBy, filterRows, selectionDomain, selectionFilters, sumCases, type Selection } from "@/domain";
import {
  formatChange,
  formatInteger,
  formatMonthRange,
  formatPercent,
  formatPeriod,
  formatRate,
} from "@/lib/format";
import { HELPLINE } from "@/config/site";
import { buildMapView, describeMapScope, type MapData } from "../dashboard/mapView";
import { buildDashboardView, type DashboardData } from "../dashboard/viewModel";

export interface ReportInput extends DashboardData {
  published: MapData["published"];
  age: Cube;
  bond: Cube;
  forms: Cube;
}

export interface ReportModel {
  fileName: string;
  title: string;
  scope: string;
  period: string;
  filters: { label: string; value: string }[];
  kpis: { label: string; value: string; context: string }[];
  insights: string[];
  breakdowns: { title: string; note?: string; rows: { label: string; cases: number; share: number }[] }[];
  map: { caption: string; legend: string[] };
  comparisonMonths?: string;
  sources: string[];
  caveat: string;
  helpline: string;
  generatedAt: string;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Same computation as the dashboard's breakdown cards, so the PDF tables match the panel.
function distribution(cube: Cube, selection: Selection, dimension: string, total?: number) {
  const rows = filterRows(cube, selectionFilters(selection));
  const denominator = total ?? sumCases(rows);
  return aggregateBy(cube, rows, dimension)
    .filter((entry) => entry.cases > 0)
    .map((entry) => ({ label: String(entry.value), cases: entry.cases, share: denominator ? entry.cases / denominator : 0 }))
    .sort((a, b) => b.cases - a.cases);
}

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const longDate = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", year: "numeric" });

export function buildReportModel(input: ReportInput, selection: Selection, now: Date): ReportModel {
  const view = buildDashboardView(input, selection);
  const mapView = buildMapView(input, selection);
  const { rate, comparison } = view;
  const monthsByYear = input.manifest.months_by_year;
  const years = selectionDomain(input.cubeBase).years;
  const yearText = selection.year === null ? `${years[0]}-${years.at(-1)}` : String(selection.year);

  const scope = [
    selection.department ?? "Todo el país",
    yearText,
    selection.violenceType && `violencia ${selection.violenceType.toLocaleLowerCase("es")}`,
    selection.risk && `riesgo ${selection.risk.toLocaleLowerCase("es")}`,
  ]
    .filter(Boolean)
    .join(", ");

  const period =
    selection.year === null
      ? formatPeriod(monthsByYear)
      : formatPeriod({ [selection.year]: monthsByYear[selection.year] ?? [] });

  return {
    fileName: `cem-violencia-${slugify(scope)}-${isoDate(now)}.pdf`,
    title: "Violencia contra las mujeres en el Perú",
    scope,
    period,
    filters: [
      { label: "Año", value: selection.year === null ? `Todos (${yearText})` : String(selection.year) },
      { label: "Departamento", value: selection.department ?? "Todos" },
      { label: "Tipo de violencia", value: selection.violenceType ?? "Todos" },
      { label: "Nivel de riesgo", value: selection.risk ?? "Todos" },
    ],
    // Wording mirrors KpiRow.tsx.
    kpis: [
      { label: "Casos atendidos", value: formatInteger(view.cases), context: period },
      {
        label: "Casos por 100,000 mujeres",
        value: rate ? formatRate(rate.rate) : "—",
        context: !rate
          ? "Elige un año para ver la tasa."
          : rate.nationalRate !== undefined
            ? `Nacional: ${formatRate(rate.nationalRate)}`
            : "Población femenina estimada por el INEI.",
      },
      {
        label: "Variación anual",
        value: comparison && comparison.change !== null ? formatChange(comparison.change) : "—",
        context: comparison
          ? `Frente a ${comparison.earlier.year}, ${formatMonthRange(comparison.months)}.`
          : selection.year === null
            ? "Elige un año para comparar."
            : "No hay un año anterior para comparar.",
      },
      {
        label: "Con riesgo severo",
        value: view.severeShare === null ? "—" : formatPercent(view.severeShare),
        context: "Sin aplicar el filtro de riesgo.",
      },
    ],
    insights: view.insights,
    breakdowns: [
      { title: "Grupo de edad", rows: distribution(input.age, selection, "age_group") },
      { title: "Vínculo con la persona agresora", rows: distribution(input.bond, selection, "aggressor_bond") },
      {
        title: "Formas de agresión más frecuentes",
        note: "Un caso puede registrar varias formas, por eso los porcentajes no suman 100%.",
        rows: distribution(input.forms, selection, "aggression_form", view.cases).slice(0, 10),
      },
    ],
    map: {
      caption: describeMapScope(mapView.year, mapView.usesLatestYear, selection),
      legend: mapView.breaks.slice(0, -1).map((low, i) => `${formatInteger(low)}-${formatInteger(mapView.breaks[i + 1] ?? low)}`),
    },
    ...(comparison && {
      comparisonMonths: `Comparaciones entre ${comparison.earlier.year} y ${comparison.later.year}: solo los meses presentes en ambos años (${formatMonthRange(comparison.months)}).`,
    }),
    sources: [
      "Registros de atención de los Centros Emergencia Mujer, 2020-2025.",
      "INEI: población femenina estimada por departamento y año.",
      "Natural Earth: límites departamentales (dominio público).",
    ],
    caveat:
      "Son casos atendidos por los CEM, no el total de mujeres que viven violencia. Muchas situaciones no se denuncian ni llegan a un servicio.",
    helpline: `${HELPLINE.label}: llama al ${HELPLINE.number}. ${HELPLINE.detail}`,
    generatedAt: longDate.format(now),
  };
}
