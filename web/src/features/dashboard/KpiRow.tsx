import { Delta } from "@/components/ui/Delta";
import { Stat } from "@/components/ui/Stat";
import { formatInteger, formatMonthRange, formatPercent, formatRate } from "@/lib/format";
import type { DashboardView } from "./viewModel";

// Cards on mobile (2 x 2); one compact strip with thin separators from lg.
const Tile = ({ children }: { children: React.ReactNode }) => (
  <div className="min-w-0 rounded-card border border-line bg-surface px-4 py-3 lg:rounded-none lg:border-0 lg:px-5 lg:py-3.5">
    {children}
  </div>
);

export function KpiRow({ view, period, year }: { view: DashboardView; period: string; year: number | null }) {
  const { rate, comparison, topDepartment } = view;
  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-line lg:rounded-card lg:border lg:border-line lg:bg-surface"
    >
      <Tile>
        <Stat
          label="Casos atendidos"
          value={formatInteger(view.cases)}
          delta={
            comparison && comparison.change !== null ? (
              <Delta
                change={comparison.change}
                reference={`${comparison.earlier.year} (${formatMonthRange(comparison.months)})`}
              />
            ) : undefined
          }
          context={
            comparison
              ? period
              : year === null
                ? `${period}. Elige un año para comparar.`
                : `${period}. No hay un año anterior para comparar.`
          }
        />
      </Tile>
      <Tile>
        <Stat
          label="Casos por 100,000 mujeres"
          value={rate ? formatRate(rate.rate) : "—"}
          comparison={
            !rate ? undefined : rate.nationalRate !== undefined ? `Nacional: ${formatRate(rate.nationalRate)}` : "Promedio nacional"
          }
          context={!rate ? "Elige un año para ver la tasa." : "Población femenina estimada por el INEI."}
        />
      </Tile>
      <Tile>
        <Stat
          label="Con riesgo severo"
          value={view.severeShare === null ? "—" : formatPercent(view.severeShare)}
          comparison="del total de casos"
          context="Sin aplicar el filtro de riesgo."
        />
      </Tile>
      <Tile>
        <Stat
          size="text"
          label="Departamento con la tasa más alta"
          value={topDepartment?.department ?? "—"}
          comparison={topDepartment ? `${formatRate(topDepartment.rate)} por 100,000 mujeres` : undefined}
          context={topDepartment ? `Año ${topDepartment.year}` : "Sin datos para este filtro."}
        />
      </Tile>
    </section>
  );
}
