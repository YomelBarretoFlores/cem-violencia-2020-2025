import { useMemo } from "react";
import { MapPin, Trophy, Users } from "lucide-react";
import { BarList, ChartFrame, Choropleth, DataTable } from "@/components/charts";
import { Card } from "@/components/ui/Card";
import { loadDepartmentRates } from "@/data/artifacts";
import { loadDepartmentShapes } from "@/data/geo";
import type { Selection } from "@/domain";
import { formatInteger, formatRate } from "@/lib/format";
import { MAP_SEQUENTIAL } from "@/styles/palette";
import { buildMapView, describeMapScope, formatRatio, profileSentence, type MapData, type MapView } from "./mapView";

const shapes = loadDepartmentShapes();
const published = loadDepartmentRates();

function Stat({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" />
      <div>
        <dt className="text-xs text-ink-subtle">{label}</dt>
        <dd className="text-sm font-medium tabular-nums text-ink">{children}</dd>
      </div>
    </div>
  );
}

function DepartmentPanel({ view }: { view: MapView }) {
  const { profile } = view;
  if (!profile) {
    return (
      <p className="text-sm leading-6 text-ink-muted">
        Toca un departamento en el mapa o en la lista para ver su información y filtrar el resto del tablero.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-6 text-ink" aria-live="polite">
        {profileSentence(profile)}
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <Stat icon={MapPin} label="Casos por 100,000 mujeres">
          {formatRate(profile.rate)}
        </Stat>
        <Stat icon={Trophy} label="Puesto por tasa">
          {`${profile.rank} de ${profile.total}`}
        </Stat>
        <Stat icon={Users} label="Casos atendidos">
          {formatInteger(profile.cases)}
        </Stat>
        <Stat icon={Users} label="Mujeres (población)">
          {formatInteger(profile.women)}
        </Stat>
        {profile.ratio !== null && (
          <Stat icon={MapPin} label="Frente a la tasa nacional">
            {`${formatRatio(profile.ratio)} veces`}
          </Stat>
        )}
        {profile.interval && (
          <Stat icon={MapPin} label="Intervalo de confianza al 95%">
            {`${formatRate(profile.interval.low)} a ${formatRate(profile.interval.high)}`}
          </Stat>
        )}
      </dl>
    </div>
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
  const toggle = (name: string) => onSelectDepartment(selection.department === name ? null : name);

  return (
    <>
      <div data-report="map" className="md:col-span-12 lg:col-span-7 [&>section]:h-full">
        <ChartFrame
          title="Casos por 100,000 mujeres según departamento"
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
          <Choropleth
            shapes={shapes}
            values={view.values}
            breaks={view.breaks}
            colors={MAP_SEQUENTIAL}
            selected={selection.department}
            onSelect={toggle}
            formatValue={formatRate}
            ariaLabel="Mapa del Perú por departamento"
          />
        </ChartFrame>
      </div>
      <div className="md:col-span-12 lg:col-span-5 [&>section]:h-full">
        <Card
          title={selection.department ?? "Información por departamento"}
          description={`Año ${view.year}. Ordenados por tasa, con los casos debajo.`}
          footer="Son casos atendidos por los CEM: no miden cuántas mujeres viven violencia."
        >
          <div className="flex flex-col gap-4">
            <DepartmentPanel view={view} />
            <div className="max-h-96 overflow-y-auto pr-1">
              <BarList
                ariaLabel="Departamentos ordenados por tasa"
                items={view.rows.map((r) => ({
                  label: r.department,
                  value: r.rate,
                  note: `${formatInteger(r.cases)} casos`,
                }))}
                formatValue={formatRate}
                highlight={selection.department}
                onSelect={toggle}
              />
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
