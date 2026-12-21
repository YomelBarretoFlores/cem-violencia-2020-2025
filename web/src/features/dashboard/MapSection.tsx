import { useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, ListOrdered, MousePointerClick } from "lucide-react";
import { ChartFrame, Choropleth, DataTable } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import { FeatureCard } from "@/components/ui/FeatureCard";
import { loadDepartmentRates } from "@/data/artifacts";
import { loadDepartmentShapes } from "@/data/geo";
import type { Selection } from "@/domain";
import { formatChange, formatInteger, formatMonthRange, formatPerThousand, formatRate } from "@/lib/format";
import { MAP_SEQUENTIAL, RATE_LEVELS } from "@/styles/palette";
import { mapFinding } from "./findings";
import { buildMapView, describeMapScope, formatRatio, levelRule, profileSentence, type MapData, type MapView } from "./mapView";

const shapes = loadDepartmentShapes();
const published = loadDepartmentRates();

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="min-w-0 px-3 first:pl-0">
      <dt className="text-caption font-semibold tracking-[0.07em] text-ink-muted uppercase">{label}</dt>
      <dd className="mt-1 font-serif text-[1.375rem] leading-none font-semibold tabular-nums text-ink">
        {value}
        {unit && <span className="mt-1 block font-sans text-caption font-medium text-ink-subtle">{unit}</span>}
      </dd>
    </div>
  );
}

function DepartmentPanel({ view }: { view: MapView }) {
  const { profile } = view;
  if (!profile) {
    return (
      <Card icon={MousePointerClick} title="Elige un departamento">
        <p className="text-body text-ink-muted">
          Toca un departamento en el mapa o en la lista para ver su información y filtrar el resto del tablero.
        </p>
      </Card>
    );
  }
  return (
    <FeatureCard kicker="Departamento seleccionado" title={profile.department} fact={`Puesto ${profile.rank} de ${profile.total}`}>
      <p className="text-body leading-6 text-ink" aria-live="polite">
        {profileSentence(profile)}
      </p>
      <dl className="grid grid-cols-3 divide-x divide-line border-y border-line py-3">
        <Metric label="Tasa" value={formatRate(profile.rate)} unit="por 100 mil" />
        <Metric label="Casos" value={formatInteger(profile.cases)} />
        <Metric label="Mujeres" value={formatInteger(profile.women)} />
      </dl>
      <ul className="flex flex-col gap-1.5 text-caption text-ink-muted">
        <li>Equivale a {formatPerThousand(profile.rate)}.</li>
        {profile.ratio !== null && <li>{`${formatRatio(profile.ratio)} veces la tasa nacional.`}</li>}
        {profile.interval && (
          <li>{`Intervalo de confianza al 95%: ${formatRate(profile.interval.low)} a ${formatRate(profile.interval.high)}.`}</li>
        )}
      </ul>
    </FeatureCard>
  );
}

const LEVEL = Object.fromEntries(RATE_LEVELS.map((l) => [l.key, l]));
// Below 1% the change reads as no relevant variation, like the KPI delta.
const FLAT = 0.01;

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-ink-subtle">Sin datos</span>;
  const direction = Math.abs(value) < FLAT ? "flat" : value > 0 ? "up" : "down";
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : null;
  return (
    <span className="inline-flex items-center justify-end gap-1 font-medium text-ink tabular-nums">
      {Icon && <Icon aria-hidden className="size-3.5" strokeWidth={2} />}
      <span className="sr-only">{{ up: "Sube", down: "Baja", flat: "Casi igual" }[direction]} </span>
      {formatChange(value)}
    </span>
  );
}

export function topTableTitle(view: MapView) {
  return view.comparison
    ? `Tasa ${view.comparison.later} y variación frente a ${view.comparison.earlier} (${formatMonthRange(view.comparison.months)})`
    : `Tasa ${view.year}: no hay un año anterior para comparar`;
}

function TopTable({ view, selected, onSelect }: { view: MapView; selected: string | null; onSelect: (name: string) => void }) {
  const title = topTableTitle(view);
  return (
    <Card
      icon={ListOrdered}
      kicker="10 departamentos con la tasa más alta"
      title={title}
      description={
        view.comparison
          ? `Casos por 100,000 mujeres. La variación compara la tasa de ambos años con los mismos meses (${formatMonthRange(view.comparison.months)}).`
          : "Casos por 100,000 mujeres."
      }
      footer="Tasas cercanas en los primeros puestos pueden no ser diferentes en términos estadísticos: revisa el intervalo de confianza en el detalle de cada departamento."
    >
      <table className="w-full table-fixed text-body">
        <caption className="sr-only">{title}</caption>
        <colgroup>
          <col />
          <col className="w-[4.75rem]" />
          <col className="w-[5.25rem]" />
        </colgroup>
        <thead>
          <tr className="border-b border-line text-left text-caption font-semibold tracking-[0.05em] text-ink-muted uppercase">
            <th scope="col" className="py-1.5 pr-2 font-semibold">Departamento</th>
            <th scope="col" className="py-1.5 px-2 text-right font-semibold">Tasa</th>
            <th scope="col" className="py-1.5 pl-2 text-right font-semibold">Variación</th>
          </tr>
        </thead>
        <tbody>
          {view.top.map((row, i) => {
            const level = LEVEL[row.level];
            return (
              <tr key={row.department} className={`border-b border-line/70 last:border-0 ${row.department === selected ? "bg-accent-soft" : ""}`}>
                <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                  <button
                    type="button"
                    aria-pressed={row.department === selected}
                    onClick={() => onSelect(row.department)}
                    className="flex w-full items-center gap-2 rounded text-left hover:text-accent-strong"
                  >
                    <span className="hidden w-5 shrink-0 text-caption text-ink-subtle tabular-nums sm:inline">{i + 1}</span>
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: level?.color }} />
                    <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-2">
                      <span className="min-w-0 truncate text-ink">{row.department}</span>
                      <span className="text-[0.6875rem] leading-tight text-ink-muted sm:ml-auto sm:shrink-0 sm:rounded-full sm:bg-band sm:px-1.5">
                        {level?.label}
                      </span>
                    </span>
                  </button>
                </th>
                <td className="py-1.5 px-2 text-right text-ink tabular-nums">{formatRate(row.rate)}</td>
                <td className="py-1.5 pl-2 text-right">
                  <Change value={row.change} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

export function MapSection({
  data,
  selection,
  onSelectDepartment,
}: {
  data: Omit<MapData, "published">;
  selection: Selection;
  onSelectDepartment: (department: string | null) => void;
}) {
  const view = useMemo(() => buildMapView({ ...data, published }, selection), [data, selection]);
  const headline = mapFinding(view.rows, view.year, selection.department);
  const toggle = (name: string) => onSelectDepartment(selection.department === name ? null : name);

  return (
    <>
      <div data-report="map" className="md:col-span-12 lg:col-span-7 [&>section]:h-full">
        <ChartFrame
          title={headline ?? "Casos por 100,000 mujeres según departamento"}
          kicker="Mapa por departamento"
          finding={headline !== null}
          description={describeMapScope(view.year, view.usesLatestYear, selection)}
          table={
            <DataTable
              caption="Casos por 100,000 mujeres según departamento"
              columns={[
                { key: "department", label: "Departamento" },
                { key: "rate", label: "Casos por 100,000 mujeres", align: "right", format: (v) => formatRate(Number(v)) },
                { key: "cases", label: "Casos", align: "right", format: (v) => formatInteger(Number(v)) },
                { key: "women", label: "Mujeres", align: "right", format: (v) => formatInteger(Number(v)) },
              ]}
              rows={view.rows}
            />
          }
        >
          <div className="-mx-2 rounded-xl border border-line/70 bg-[#f4f6f0] p-2 sm:mx-0 sm:p-4">
          <Choropleth
            shapes={shapes}
            values={view.values}
            breaks={view.breaks}
            colors={MAP_SEQUENTIAL}
            categories={[...RATE_LEVELS]}
            categoryOf={view.levels}
            selected={selection.department}
            onSelect={toggle}
            formatValue={formatRate}
            ariaLabel="Mapa del Perú por departamento"
          />
          </div>
          <p className="mt-2 text-caption text-ink-subtle">{levelRule(view.nationalRate)}</p>
        </ChartFrame>
      </div>
      <div className="flex flex-col gap-3 md:col-span-12 lg:col-span-5 [&>section]:shrink-0">
        <TopTable view={view} selected={selection.department} onSelect={toggle} />
        <DepartmentPanel view={view} />
      </div>
    </>
  );
}
