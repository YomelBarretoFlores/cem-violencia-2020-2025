import { useMemo } from "react";
import { ChartFrame, DataTable, LineChart } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import { loadCubeBase, loadDepartmentRates, loadManifest, loadPopulation } from "@/data/artifacts";
import { selectionDomain } from "@/domain";
import { formatInteger, formatMonthYear, formatPeriod } from "@/lib/format";
import { ReportActions } from "../report/ReportActions";
import { Breakdowns } from "./Breakdowns";
import { FilterBar } from "./FilterBar";
import { KpiRow } from "./KpiRow";
import { MapSection } from "./MapSection";
import { useSelection } from "./useSelection";
import { buildDashboardView } from "./viewModel";

const data = { cubeBase: loadCubeBase(), population: loadPopulation(), manifest: loadManifest() };
const reportData = { ...data, published: loadDepartmentRates() };
const domain = selectionDomain(data.cubeBase);

// Chart roles, so the "Ver tabla" icon button inside the same card is never picked up.
const CHART_ROLE = { trend: "img", map: "group" } as const;
const findSvg = (name: "trend" | "map") =>
  document.querySelector<SVGSVGElement>(`[data-report="${name}"] svg[role="${CHART_ROLE[name]}"]`);
const TREND_COLOR = "#1c665d";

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

  return (
    <div className="flex flex-col gap-3">
      <div className="z-10 -mx-4 bg-page px-4 sm:-mx-6 sm:px-6 lg:sticky lg:top-0 lg:py-2">
        <FilterBar
          domain={domain}
          monthsByYear={monthsByYear}
          selection={selection}
          onChange={update}
          onReset={reset}
        />
      </div>
      <ReportActions data={reportData} selection={selection} findSvg={findSvg} />
      <KpiRow view={view} period={period} year={selection.year} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div data-report="trend" className="md:col-span-12 lg:col-span-8 [&>section]:h-full">
          <ChartFrame
            title="Casos por mes"
            description="2020–2025. Los meses sin registro quedan en blanco; el año elegido aparece sombreado."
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
              ariaLabel="Casos atendidos por mes, 2020 a 2025"
              series={[{ id: "cases", label: "Casos", color: TREND_COLOR, points }]}
              formatX={(x) => formatMonthYear(x.getUTCFullYear(), x.getUTCMonth() + 1)}
              formatY={formatInteger}
              highlightX={highlight}
            />
          </ChartFrame>
        </div>
        <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
          <Card
            title="En pocas palabras"
            footer="Son casos atendidos por los CEM: no miden cuántas mujeres viven violencia."
          >
            <ul className="flex flex-col gap-2.5 text-sm leading-6 text-ink" aria-live="polite">
              {view.insights.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          </Card>
        </div>
        <MapSection data={data} selection={selection} onSelectDepartment={(department) => update({ department })} />
        <Breakdowns view={view} selection={selection} />
      </div>
    </div>
  );
}
