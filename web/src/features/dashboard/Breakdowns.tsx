import { useCallback } from "react";
import { BarList, ChartFrame, DataTable, StackedBarChart } from "@/components/charts";
import { loadBreakdownCube, loadFormsCube, type BreakdownName } from "@/data/artifacts";
import { RISK_LEVELS } from "@/data/constants";
import type { Cube } from "@/data/schemas";
import { distribution, type DistributionRow, type Selection } from "@/domain";
import { formatInteger, formatPercent } from "@/lib/format";
import { RISK_COLORS, VIOLENCE_TYPE_COLORS } from "@/styles/palette";
import { ageFinding, bondFinding, formsFinding, typeRiskFinding } from "./findings";
import { useCube } from "./useCube";
import type { DashboardView } from "./viewModel";

// Aggression forms are labeled "<type> - <form>": the bar takes its violence type's color.
const formColor = (label: string) => {
  const type = Object.keys(VIOLENCE_TYPE_COLORS).find((t) => label.startsWith(t.split(" ")[0] as string));
  return type ? VIOLENCE_TYPE_COLORS[type as keyof typeof VIOLENCE_TYPE_COLORS] : undefined;
};

// Lists show the top few by default; the table view keeps every row.
const LIST_LIMIT = 5;

const casesColumns = (label: string) => [
  { key: "label", label },
  { key: "cases", label: "Casos", align: "right" as const, format: (v: unknown) => formatInteger(Number(v)) },
  { key: "share", label: "%", align: "right" as const, format: (v: unknown) => formatPercent(Number(v), 1) },
];


function Empty({ error }: { error: boolean }) {
  return (
    <p role="status" className="py-8 text-center text-xs text-ink-subtle">
      {error ? "No se pudieron cargar los datos." : "No hay casos registrados con esta selección."}
    </p>
  );
}

function BreakdownCard({ title, kicker, finding, description, dimension, load, selection, maxItems, total, note, colorOf }: {
  title: string;
  kicker: string;
  finding: (rows: DistributionRow[]) => string | null;
  description: string;
  dimension: string;
  load: () => Promise<Cube>;
  selection: Selection;
  maxItems?: number;
  total?: number;
  note?: string;
  colorOf?: (label: string) => string | undefined;
}) {
  const state = useCube(load);
  if (state.status === "loading") {
    return <ChartFrame title={title} kicker={kicker} description={description} table={null} loading minHeight={200}>{null}</ChartFrame>;
  }
  if (state.status === "error") {
    return (
      <ChartFrame title={title} kicker={kicker} description={description} table={null}>
        <Empty error />
      </ChartFrame>
    );
  }
  const items = distribution(state.cube, selection, dimension, total);
  const shown = items.slice(0, maxItems);
  const headline = finding(items);
  return (
    <ChartFrame
      title={headline ?? title}
      kicker={kicker}
      finding={headline !== null}
      description={description}
      table={<DataTable caption={title} columns={casesColumns(title)} rows={shown} />}
    >
      {items.length === 0 ? (
        <Empty error={false} />
      ) : (
        <BarList
          ariaLabel={title}
          items={items.map((i) => ({ label: i.label, value: i.cases, note: formatPercent(i.share), color: colorOf?.(i.label) }))}
          formatValue={formatInteger}
          maxItems={maxItems}
          accent="first"
          limit={LIST_LIMIT}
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

  const riskHeadline = typeRiskFinding(typeRows);

  return (
    <>
      <div className="md:col-span-6 lg:col-span-4 [&>section]:h-full">
        <ChartFrame
          title={riskHeadline ?? "Tipo de violencia y nivel de riesgo"}
          kicker="Tipo de violencia y riesgo"
          finding={riskHeadline !== null}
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
          kicker="Grupo de edad"
          finding={ageFinding}
          description="Edad de la mujer atendida."
          dimension="age_group"
          load={loadAge}
          selection={selection}
        />
      </div>
      <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
        <BreakdownCard
          title="Vínculo con la persona agresora"
          kicker="Vínculo con la persona agresora"
          finding={bondFinding}
          description="Relación declarada en la atención."
          dimension="aggressor_bond"
          load={loadBond}
          selection={selection}
        />
      </div>
      <div className="md:col-span-12 [&>section]:h-full">
        <BreakdownCard
          title="Formas de agresión más frecuentes"
          kicker="Formas de agresión"
          finding={formsFinding}
          colorOf={formColor}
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
