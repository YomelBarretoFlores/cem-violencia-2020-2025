import { useMemo } from "react";
import { ChartFrame, DataTable, LineChart } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import type { Cube } from "@/data/schemas";
import type { MonthsByYear, Selection } from "@/domain";
import { compareYearsDetailed, comparisonSentences } from "@/domain/comparison";
import { formatChange, formatInteger, formatMonthRange } from "@/lib/format";
import { VIOLENCE_TYPE_COLORS } from "@/styles/palette";
import { Field } from "./Field";
import { TypeBars } from "./TypeBars";
import type { ComparisonDomain, ComparisonParams } from "./params";

const COLOR_A = VIOLENCE_TYPE_COLORS.Psicológica;
const COLOR_B = VIOLENCE_TYPE_COLORS.Física;
const ALL = "";

const Tile = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-card border border-line bg-surface px-4 py-3">{children}</div>
);

const monthLabel = (date: Date) => formatMonthRange([date.getMonth() + 1]);
const signed = (value: number) => (value === 0 ? "0" : `${value > 0 ? "+" : "\u2212"}${formatInteger(Math.abs(value))}`);

interface Props {
  cubeBase: Cube;
  domain: ComparisonDomain;
  monthsByYear: MonthsByYear;
  params: ComparisonParams;
  onChange: (patch: Partial<ComparisonParams>) => void;
}

export function YearComparison({ cubeBase, domain, monthsByYear, params, onChange }: Props) {
  const { yearA, yearB } = params;
  const detail = useMemo(() => {
    const selection: Selection = {
      year: null,
      department: params.department,
      violenceType: params.violenceType,
      risk: params.risk,
    };
    return compareYearsDetailed(cubeBase, selection, yearA, yearB, monthsByYear);
  }, [cubeBase, monthsByYear, params.department, params.violenceType, params.risk, yearA, yearB]);

  const yearLabel = (year: number) => {
    const months = monthsByYear[String(year)] ?? [];
    return months.length < 12 ? `${year} (${formatMonthRange(months)})` : String(year);
  };
  const yearOptions = [...domain.years].reverse().map((y) => ({ value: String(y), label: yearLabel(y) }));
  const monthsLabel = formatMonthRange(detail.months);
  const sentences = comparisonSentences(detail);

  // Months outside the shared set stay empty so the line never bridges a gap.
  const first = Math.min(...detail.months);
  const last = Math.max(...detail.months);
  const byMonth = new Map(detail.monthly.map((m) => [m.month, m]));
  const span = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
  const point = (month: number, key: "earlier" | "later") => ({
    x: new Date(2001, month - 1, 1),
    y: byMonth.get(month)?.[key] ?? null,
  });

  return (
    <section aria-labelledby="comparar-anios" className="flex flex-col gap-3">
      <h2 id="comparar-anios" className="text-base font-semibold text-ink">
        Comparar años
      </h2>
      <div className="grid grid-cols-1 gap-3 rounded-card border border-line bg-surface p-3 sm:grid-cols-3">
        <Field
          id="comparar-anio-a"
          label="Año A"
          value={String(yearA)}
          onChange={(value) => onChange({ yearA: Number(value) })}
          options={yearOptions.map((o) => ({ ...o, disabled: o.value === String(yearB) }))}
        />
        <Field
          id="comparar-anio-b"
          label="Año B"
          value={String(yearB)}
          onChange={(value) => onChange({ yearB: Number(value) })}
          options={yearOptions.map((o) => ({ ...o, disabled: o.value === String(yearA) }))}
        />
        <Field
          id="comparar-departamento"
          label="Departamento"
          value={params.department ?? ALL}
          onChange={(value) => onChange({ department: value || null })}
          options={[{ value: ALL, label: "Todo el país" }, ...domain.departments.map((d) => ({ value: d, label: d }))]}
        />
      </div>

      <div className="rounded-card border border-line bg-surface px-4 py-3">
        <p className="text-base font-semibold text-ink">Meses comparados: {monthsLabel}</p>
        <p className="mt-1 text-xs text-ink-muted">
          Solo se suman los meses que ambos años tienen registrados, para que la comparación sea justa.
        </p>
        {detail.partial.map((year) => {
          const missing = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !(monthsByYear[String(year)] ?? []).includes(m));
          return (
            <p key={year} className="mt-1 text-xs text-ink-muted">
              {year} no tiene registros de {formatMonthRange(missing)}: es un año parcial.
            </p>
          );
        })}
      </div>

      <section aria-label="Indicadores de la comparación" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile>
          <Stat label={`Casos en ${yearA}`} value={formatInteger(detail.earlier.cases)} context={monthsLabel} />
        </Tile>
        <Tile>
          <Stat label={`Casos en ${yearB}`} value={formatInteger(detail.later.cases)} context={monthsLabel} />
        </Tile>
        <Tile>
          <Stat
            label="Variación"
            value={detail.change === null ? "—" : formatChange(detail.change)}
            context={detail.change === null ? `${yearA} no tiene casos.` : `${yearB} frente a ${yearA}.`}
          />
        </Tile>
        <Tile>
          <Stat label="Diferencia en casos" value={signed(detail.casesDelta)} context={`${yearB} frente a ${yearA}.`} />
        </Tile>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-12 lg:col-span-8 [&>section]:h-full">
          <ChartFrame
            title="Casos por mes"
            description={`Solo ${monthsLabel}. Los meses sin registro en alguno de los años quedan en blanco.`}
            table={
              <DataTable
                caption={`Casos por mes, ${yearA} y ${yearB}`}
                columns={[
                  { key: "month", label: "Mes" },
                  { key: "earlier", label: String(yearA), align: "right", format: (v) => formatInteger(Number(v)) },
                  { key: "later", label: String(yearB), align: "right", format: (v) => formatInteger(Number(v)) },
                  { key: "delta", label: "Diferencia", align: "right", format: (v) => signed(Number(v)) },
                ]}
                rows={detail.monthly.map((m) => ({
                  month: formatMonthRange([m.month]),
                  earlier: m.earlier,
                  later: m.later,
                  delta: m.later - m.earlier,
                }))}
              />
            }
          >
            <LineChart
              ariaLabel={`Casos por mes en ${yearA} y ${yearB}, meses comparados: ${monthsLabel}`}
              series={[
                { id: "a", label: String(yearA), color: COLOR_A, points: span.map((m) => point(m, "earlier")) },
                { id: "b", label: String(yearB), color: COLOR_B, points: span.map((m) => point(m, "later")) },
              ]}
              formatX={monthLabel}
              formatY={formatInteger}
            />
          </ChartFrame>
        </div>
        <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
          <Card
            title="En pocas palabras"
            footer="Son casos atendidos por los CEM: no miden cuántas mujeres viven violencia."
          >
            <ul className="flex flex-col gap-2.5 text-sm leading-6 text-ink" aria-live="polite">
              {sentences.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="md:col-span-12 [&>section]:h-full">
          <ChartFrame
            title="Casos por tipo de violencia"
            description={`${yearA} y ${yearB}, ${monthsLabel}.`}
            table={
              <DataTable
                caption={`Casos por tipo de violencia, ${yearA} y ${yearB}`}
                columns={[
                  { key: "type", label: "Tipo de violencia" },
                  { key: "earlier", label: String(yearA), align: "right", format: (v) => formatInteger(Number(v)) },
                  { key: "later", label: String(yearB), align: "right", format: (v) => formatInteger(Number(v)) },
                  { key: "change", label: "Variación", align: "right", format: (v) => (v === null ? "—" : formatChange(Number(v))) },
                ]}
                rows={detail.byType}
              />
            }
          >
            <TypeBars
              ariaLabel={`Casos por tipo de violencia en ${yearA} y ${yearB}`}
              rows={detail.byType}
              years={[yearA, yearB]}
              colors={[COLOR_A, COLOR_B]}
            />
          </ChartFrame>
        </div>
      </div>
    </section>
  );
}
