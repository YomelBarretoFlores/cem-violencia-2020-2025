import { useMemo } from "react";
import { Lightbulb } from "lucide-react";
import { ChartFrame, DataTable, LineChart } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import { Details } from "@/components/ui/Details";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { selectionDomain } from "@/domain";
import { formatInteger, formatMonthYear, formatPeriod } from "@/lib/format";
import { ReportActions } from "../report/ReportActions";
import { Breakdowns } from "./Breakdowns";
import { FilterBar } from "./FilterBar";
import { buildHighlights, trendFinding } from "./findings";
import { KpiRow } from "./KpiRow";
import { MapSection } from "./MapSection";
import { missingMonthBands } from "./monthBands";
import { useSelection } from "./useSelection";
import { buildDashboardView, scopeLabel } from "./viewModel";

const data = { cubeBase: loadCubeBase(), population: loadPopulation(), manifest: loadManifest() };
const reportData = { ...data, published: loadDepartmentRates() };
const domain = selectionDomain(data.cubeBase);

// Chart roles, so the "Ver tabla" icon button inside the same card is never picked up.
const CHART_ROLE = { trend: "img", map: "group" } as const;
const findSvg = (name: "trend" | "map") =>
  document.querySelector<SVGSVGElement>(`[data-report="${name}"] svg[role="${CHART_ROLE[name]}"]`);
const TREND_COLOR = "#2d6a4f";
const BADGES = ["bg-accent", "bg-blue", "bg-signal", "bg-ochre"] as const;
const bands = missingMonthBands(data.manifest.months_by_year);
const allYears = Object.keys(data.manifest.months_by_year).map(Number).sort((a, b) => a - b);
const periodYears = `${allYears[0]}–${allYears.at(-1)}`;

function Definitions() {
  const terms: [string, string][] = [
    ["Casos atendidos", "Casos registrados por los Centros Emergencia Mujer (CEM). Son registros de atención de un servicio: no miden cuántas mujeres viven violencia (prevalencia), solo las que llegaron a pedir ayuda."],
    ["Casos por 100,000 mujeres", "Los casos atendidos divididos entre la población femenina estimada por el INEI, multiplicados por 100,000. Sirve para comparar departamentos de distinto tamaño. Solo se calcula cuando eliges un año."],
    ["Nivel de riesgo", "Lo asigna el personal del CEM al evaluar cada caso. Es una valoración del servicio, no una medición independiente."],
    ["Variación", "Compara con el año anterior usando solo los meses que ambos años tienen registrados, para que la comparación sea justa."],
  ];
  return (
    <Details summary="¿Qué significa cada indicador?">
      <dl className="flex flex-col gap-2.5 text-body">
        {terms.map(([term, text]) => (
          <div key={term}>
            <dt className="font-medium text-ink">{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </Details>
  );
}

export function Dashboard() {
  const { selection, update, reset } = useSelection(domain);
  const view = useMemo(() => buildDashboardView(data, selection), [selection]);
  const monthsByYear = data.manifest.months_by_year;
  const period =
    selection.year === null
      ? formatPeriod(monthsByYear)
      : formatPeriod({ [selection.year]: monthsByYear[selection.year] ?? [] });

  const points = view.trend.map((p) => ({ x: new Date(Date.UTC(p.year, p.month - 1, 1)), y: p.cases }));
  const highlight =
    selection.year === null
      ? undefined
      : { from: new Date(Date.UTC(selection.year, 0, 1)), to: new Date(Date.UTC(selection.year, 11, 1)) };
  const annotations =
    selection.year === null ? undefined : [{ x: new Date(Date.UTC(selection.year, 0, 1)), label: `Año ${selection.year}` }];
  const trendHeadline = trendFinding(view.trend, selection.year);
  const highlights = useMemo(() => buildHighlights(data, selection, view.comparison), [selection, view.comparison]);

  return (
    <div className="flex flex-col gap-4">
      <div className="z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:sticky lg:top-(--header-h) lg:-mt-2 lg:bg-page/85 lg:py-2 lg:backdrop-blur-md">
        <FilterBar
          domain={domain}
          monthsByYear={monthsByYear}
          selection={selection}
          onChange={update}
          onReset={reset}
        />
      </div>
      <KpiRow view={view} period={period} year={selection.year} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <MapSection data={data} selection={selection} onSelectDepartment={(department) => update({ department })} />
        <div data-report="trend" className="md:col-span-12 lg:col-span-8 [&>section]:h-full">
          <ChartFrame
            title={trendHeadline ?? "Casos por mes"}
            kicker="Evolución mensual"
            finding={trendHeadline !== null}
            description={`${periodYears}. Los meses sin registro aparecen sombreados; el año elegido, resaltado.`}
            table={
              <DataTable
                caption="Casos por mes"
                columns={[
                  { key: "month", label: "Mes" },
                  { key: "cases", label: "Casos", align: "right", format: (v) => (v === null ? "Sin datos" : formatInteger(Number(v))) },
                ]}
                rows={view.trend.map((p) => ({ month: formatMonthYear(p.year, p.month), cases: p.cases }))}
              />
            }
          >
            <LineChart
              ariaLabel={`Casos atendidos por mes, ${allYears[0]} a ${allYears.at(-1)}`}
              series={[{ id: "cases", label: "Casos", color: TREND_COLOR, points }]}
              formatX={(x) => formatMonthYear(x.getUTCFullYear(), x.getUTCMonth() + 1)}
              formatY={formatInteger}
              highlightX={highlight}
              annotations={annotations}
              bands={bands}
              height={260}
            />
          </ChartFrame>
        </div>
        <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
          <Card
            icon={Lightbulb}
            title="Lo destacado de tu selección"
            description={`Casos ${scopeLabel(selection, allYears)}`}
            footer="Son casos atendidos por los CEM: no miden cuántas mujeres viven violencia."
          >
            <ol className="flex flex-col gap-3 text-body leading-6 text-ink" aria-live="polite">
              {highlights.map((sentence, i) => (
                <li key={sentence} className="flex gap-3">
                  <span aria-hidden className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold text-white ${BADGES[i % BADGES.length]}`}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span>{sentence}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <Breakdowns view={view} selection={selection} />
      </div>
      <Definitions />
      <ReportActions data={reportData} selection={selection} findSvg={findSvg} />
    </div>
  );
}
