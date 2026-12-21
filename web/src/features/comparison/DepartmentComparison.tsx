import { useMemo } from "react";
import { BarList, ChartFrame, DataTable, LineChart } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import type { Cube, DepartmentRates, Population } from "@/data/schemas";
import type { MonthsByYear } from "@/domain";
import { departmentComparisonSentences, departmentRateSeries, departmentsInYear } from "@/domain/comparison";
import { formatInteger, formatRate } from "@/lib/format";
import { VIOLENCE_TYPE_COLORS } from "@/styles/palette";
import { Field } from "./Field";
import { MAX_DEPARTMENTS, type ComparisonDomain, type ComparisonParams } from "./params";

// Categorical colors validated for adjacent pairs: always paired with a legend and end labels.
const DEPARTMENT_COLORS = [VIOLENCE_TYPE_COLORS.Psicológica, VIOLENCE_TYPE_COLORS.Física, VIOLENCE_TYPE_COLORS.Sexual];
const NATIONAL_COLOR = "#6b645b";
const NONE = "";

const formatInterval = (ci: { low: number; high: number } | null) =>
  ci ? `${formatRate(ci.low)} a ${formatRate(ci.high)}` : "No disponible con filtros";

interface Props {
  cubeBase: Cube;
  population: Population;
  published: DepartmentRates;
  domain: ComparisonDomain;
  monthsByYear: MonthsByYear;
  params: ComparisonParams;
  onChange: (patch: Partial<ComparisonParams>) => void;
}

export function DepartmentComparison({ cubeBase, population, published, domain, monthsByYear, params, onChange }: Props) {
  const { departments, year } = params;
  const filters = useMemo(
    () => ({ violenceType: params.violenceType, risk: params.risk }),
    [params.violenceType, params.risk],
  );
  const { years, series } = useMemo(
    () => departmentRateSeries(cubeBase, population, departments, domain.years, filters, monthsByYear),
    [cubeBase, population, departments, domain.years, filters, monthsByYear],
  );
  const inYear = useMemo(
    () => departmentsInYear(cubeBase, population, published, departments, year, filters),
    [cubeBase, population, published, departments, year, filters],
  );
  const sentences = departmentComparisonSentences(series, inYear, year);
  const unfiltered = filters.violenceType === null && filters.risk === null;

  function setSlot(index: number, value: string) {
    const next = [...departments];
    if (value === NONE) next.splice(index, 1);
    else next[index] = value;
    onChange({ departments: next });
  }

  const colorOf = (index: number, department: string | null) =>
    department === null ? NATIONAL_COLOR : (DEPARTMENT_COLORS[index] ?? NATIONAL_COLOR);
  const firstYear = years[0];
  const lastYear = years.at(-1);
  const rowsForList = [...inYear.rows, inYear.national];

  return (
    <section aria-labelledby="comparar-departamentos" className="flex flex-col gap-3">
      <h2 id="comparar-departamentos" className="text-base font-semibold text-ink">
        Comparar departamentos
      </h2>
      <div className="grid grid-cols-2 gap-3 rounded-card border border-line bg-surface p-3 lg:grid-cols-4">
        {Array.from({ length: MAX_DEPARTMENTS }, (_, i) => (
          <Field
            key={i}
            id={`comparar-departamento-${i + 1}`}
            label={`Departamento ${i + 1}`}
            value={departments[i] ?? NONE}
            disabled={i > departments.length}
            onChange={(value) => setSlot(i, value)}
            options={[
              { value: NONE, label: "Ninguno" },
              ...domain.departments.map((d) => ({ value: d, label: d, disabled: departments.includes(d) && departments[i] !== d })),
            ]}
          />
        ))}
        <Field
          id="comparar-anio-tasas"
          label="Año de la comparación"
          value={String(year)}
          onChange={(value) => onChange({ year: Number(value) })}
          options={[...domain.completeYears].reverse().map((y) => ({ value: String(y), label: String(y) }))}
        />
      </div>

      <div className="rounded-card border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
        <p>
          Las tasas se calculan por cada 100,000 mujeres y solo con años completos
          {firstYear !== undefined && lastYear !== undefined ? ` (${firstYear}–${lastYear})` : ""}. 2020 queda fuera
          porque no tiene registros de abril a junio y su tasa anual no sería comparable.
        </p>
        <p className="mt-1">
          Al comparar departamentos en un mismo año, todos usan los mismos meses por construcción.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-12 lg:col-span-8 [&>section]:h-full">
          <ChartFrame
            title="Tasa anual por departamento"
            description="Casos por cada 100,000 mujeres, años completos."
            table={
              <DataTable
                caption="Tasa anual por cada 100,000 mujeres"
                columns={[
                  { key: "year", label: "Año" },
                  ...series.map((s) => ({
                    key: s.label,
                    label: s.label,
                    align: "right" as const,
                    format: (v: unknown) => formatRate(Number(v)),
                  })),
                ]}
                rows={years.map((y, i) => ({
                  year: y,
                  ...Object.fromEntries(series.map((s) => [s.label, s.points[i]?.rate ?? 0])),
                }))}
              />
            }
          >
            <LineChart
              ariaLabel={`Tasa anual por cada 100,000 mujeres: ${series.map((s) => s.label).join(", ")}`}
              series={series.map((s, i) => ({
                id: s.label,
                label: s.label,
                color: colorOf(i, s.department),
                points: s.points.map((p) => ({ x: new Date(p.year, 0, 1), y: p.rate })),
              }))}
              formatX={(x) => String(x.getFullYear())}
              formatY={formatRate}
              formatTick={formatInteger}
            />
          </ChartFrame>
        </div>
        <div className="md:col-span-12 lg:col-span-4 [&>section]:h-full">
          <Card
            title="En pocas palabras"
            footer="Son casos atendidos por los CEM: reflejan quiénes llegaron a un CEM, no cuántas mujeres viven violencia."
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
            title={`Tasas en ${year}`}
            description={
              unfiltered
                ? "Casos por cada 100,000 mujeres, con intervalo de confianza del 95 %."
                : "Casos por cada 100,000 mujeres. El intervalo de confianza solo se publica sin filtros."
            }
            table={
              <DataTable
                caption={`Tasas por cada 100,000 mujeres en ${year}`}
                columns={[
                  { key: "label", label: "Territorio" },
                  { key: "cases", label: "Casos", align: "right", format: (v) => formatInteger(Number(v)) },
                  { key: "rate", label: "Tasa", align: "right", format: (v) => formatRate(Number(v)) },
                  { key: "ci", label: "Intervalo del 95 %", align: "right" },
                ]}
                rows={rowsForList.map((r) => ({ label: r.label, cases: r.cases, rate: r.rate, ci: r.ci ? formatInterval(r.ci) : "—" }))}
              />
            }
          >
            <BarList
              ariaLabel={`Tasas por cada 100,000 mujeres en ${year}`}
              items={rowsForList.map((r) => ({
                label: r.label,
                value: r.rate,
                note: `${formatInteger(r.cases)} casos${r.ci ? ` · intervalo del 95 %: ${formatInterval(r.ci)}` : ""}`,
              }))}
              formatValue={formatRate}
            />
          </ChartFrame>
        </div>
      </div>
    </section>
  );
}
