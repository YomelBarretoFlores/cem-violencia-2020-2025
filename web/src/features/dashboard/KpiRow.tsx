import { Stat } from "@/components/ui/Stat";
import { formatChange, formatInteger, formatMonthRange, formatPercent, formatRate } from "@/lib/format";
import type { DashboardView } from "./viewModel";

const Tile = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-card border border-line bg-surface px-4 py-3">{children}</div>
);

export function KpiRow({ view, period, year }: { view: DashboardView; period: string; year: number | null }) {
  const { rate, comparison } = view;
  return (
    <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile>
        <Stat label="Casos atendidos" value={formatInteger(view.cases)} context={period} />
      </Tile>
      <Tile>
        <Stat
          label="Casos por 100,000 mujeres"
          value={rate ? formatRate(rate.rate) : "—"}
          context={
            !rate
              ? "Elige un año para ver la tasa."
              : rate.nationalRate !== undefined
                ? `Nacional: ${formatRate(rate.nationalRate)}`
                : "Población femenina estimada por el INEI."
          }
        />
      </Tile>
      <Tile>
        <Stat
          label="Variación anual"
          value={comparison && comparison.change !== null ? formatChange(comparison.change) : "—"}
          context={
            comparison
              ? `Frente a ${comparison.earlier.year}, ${formatMonthRange(comparison.months)}.`
              : year === null
                ? "Elige un año para comparar."
                : "No hay un año anterior para comparar."
          }
        />
      </Tile>
      <Tile>
        <Stat
          label="Con riesgo severo"
          value={view.severeShare === null ? "—" : formatPercent(view.severeShare)}
          context="Sin aplicar el filtro de riesgo."
        />
      </Tile>
    </section>
  );
}
