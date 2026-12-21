import { useCallback } from "react";
import { BarList, ChartFrame, DataTable, StackedBarChart } from "@/components/charts";
import { loadBreakdownCube, loadFormsCube, type BreakdownName } from "@/data/artifacts";
import { RISK_LEVELS } from "@/data/constants";
import type { Cube } from "@/data/schemas";
import { aggregateBy, filterRows, selectionFilters, sumCases, type Selection } from "@/domain";
import { formatInteger, formatPercent } from "@/lib/format";
import { RISK_COLORS } from "@/styles/palette";
import { useCube } from "./useCube";
import type { DashboardView } from "./viewModel";

const casesColumns = (label: string) => [
  { key: "label", label },
  { key: "cases", label: "Casos", align: "right" as const, format: (v: unknown) => formatInteger(Number(v)) },
  { key: "share", label: "%", align: "right" as const, format: (v: unknown) => formatPercent(Number(v), 1) },
];

function distribution(cube: Cube, selection: Selection, dimension: string, total?: number) {
  const rows = filterRows(cube, selectionFilters(selection));
  const denominator = total ?? sumCases(rows);
  return aggregateBy(cube, rows, dimension)
    .filter((entry) => entry.cases > 0)
    .map((entry) => ({ label: String(entry.value), cases: entry.cases, share: denominator ? entry.cases / denominator : 0 }));
}

function Pending({ state }: { state: "loading" | "error" }) {
  return (
    <p role="status" className="py-8 text-center text-xs text-ink-subtle">
      {state === "loading" ? "Cargando datos…" : "No se pudieron cargar los datos."}
    </p>
  );
}

function BreakdownCard({ title, description, dimension, load, selection, maxItems, total, note }: {
  title: string;
  description: string;
  dimension: string;
  load: () => Promise<Cube>;
  selection: Selection;
  maxItems?: number;
  total?: number;
  note?: string;
}) {
  const state = useCube(load);
  if (state.status !== "ready") {
    return (
      <ChartFrame title={title} description={description} table={null}>
        <Pending state={state.status} />
      </ChartFrame>
    );
  }
  const items = distribution(state.cube, selection, dimension, total);
  const shown = [...items].sort((a, b) => b.cases - a.cases).slice(0, maxItems);
  return (
    <ChartFrame
      title={title}
      description={description}
      table={<DataTable caption={title} columns={casesColumns(title)} rows={shown} />}
    >
      {items.length === 0 ? (
        <Pending state="error" />
      ) : (
        <BarList
          ariaLabel={title}
          items={items.map((i) => ({ label: i.label, value: i.cases, note: formatPercent(i.share) }))}
          formatValue={formatInteger}
          maxItems={maxItems}
        />
      )}
      {note && <p className="mt-2 text-xs text-ink-subtle">{note}</p>}
    </ChartFrame>
  );
}

const breakdown = (name: BreakdownName) => () => loadBreakdownCube(name);
const loadAge = breakdown("age_group");
const loadBond = breakdown("aggressor_bond");

export function Breakdowns({ view, selection }: { view: DashboardView; selection: Selection }) {
  const loadForms = useCallback(() => loadFormsCube(), []);
  const keys = RISK_LEVELS.map((risk) => ({ key: risk, label: risk, color: RISK_COLORS[risk] }));
  const typeRows = view.typeByRisk
    .map((c) => ({ ...c, total: RISK_LEVELS.reduce((s, r) => s + c.values[r], 0) }))
    .filter((c) => c.total > 0);

  return (
    <>
      <div className="md:col-span-6 lg:col-span-4 [&>section]:h-full">
        <ChartFrame
          title="Tipo de violencia y nivel de riesgo"
          description="Proporción de cada nivel de riesgo dentro de cada tipo."
          table={
            <DataTable
              caption="Casos por tipo de violencia y nivel de riesgo"
              columns={[
                { key: "label", label: "Tipo" },
                ...RISK_LEVELS.map((r) => ({ key: r, label: r, align: "right" as const, format: (v: unknown) => formatInteger(Number(v)) })),
                { key: "total", label: "Total", align: "right" as const, format: (v: unknown) => formatInteger(Number(v)) },
              ]}
              rows={typeRows.map((c) => ({ label: c.label, ...c.values, total: c.total }))}
            />
          }
        >
          <StackedBarChart
            ariaLabel="Nivel de riesgo por tipo de violencia"
            categories={typeRows.map(({ label, values }) => ({ label, values }))}
            keys={keys}
            formatValue={formatInteger}
          />
        </ChartFrame>
      </div>
      <div className="md:col-span-6 lg:col-span-4 [&>section]:h-full">
        <BreakdownCard
          title="Grupo de edad"
          description="Edad de la mujer atendida."
          dimension="age_group"
          load={loadAge}
          selection={selection}
        />
      </div>
      <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
        <BreakdownCard
          title="Vínculo con la persona agresora"
          description="Relación declarada en la atención."
          dimension="aggressor_bond"
          load={loadBond}
          selection={selection}
        />
      </div>
      <div className="md:col-span-12 [&>section]:h-full">
        <BreakdownCard
          title="Formas de agresión más frecuentes"
          description="Las 10 formas registradas con más casos."
          dimension="aggression_form"
          load={loadForms}
          selection={selection}
          maxItems={10}
          total={view.cases}
          note="Un caso puede registrar varias formas, por eso los porcentajes no suman 100%."
        />
      </div>
    </>
  );
}
