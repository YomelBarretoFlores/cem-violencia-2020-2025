import { Activity, MapPinned, ShieldAlert, Users } from "lucide-react";
import { Sparkline } from "@/components/charts";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Delta } from "@/components/ui/Delta";
import { Stat } from "@/components/ui/Stat";
import { formatInteger, formatMonthRange, formatPercent, formatPerThousand, formatRate } from "@/lib/format";
import type { DashboardView } from "./viewModel";

const SIGNAL = "#b4532a";
const BLUE = "#2f5f9e";

const Tile = ({ children, delay, tone, wide }: { children: React.ReactNode; delay: number; tone: string; wide?: boolean }) => (
  <div
    className={`${wide ? "col-span-2 sm:col-span-1" : ""} relative flex min-w-0 animate-rise flex-col overflow-hidden border-t-[3px] ${tone} rounded-card border border-line/80 bg-surface p-3.5 shadow-card transition-shadow hover:shadow-lift sm:p-5`}
    style={{ animationDelay: `${delay}ms` }}
  >
    {children}
  </div>
);

function TopThree({ rows }: { rows: DashboardView["topDepartments"] }) {
  const max = rows[0]?.rate ?? 1;
  return (
    <ol aria-label="Tres departamentos con la tasa más alta" className="flex flex-col gap-1.5">
      {rows.map((row, i) => (
        <li key={row.department} className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 text-caption">
          <span className={`grid size-4 place-items-center rounded-full text-[0.625rem] font-semibold text-white ${i === 0 ? "bg-ochre" : "bg-ink-subtle"}`}>
            {i + 1}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-ink">{row.department}</span>
            <span aria-hidden className="h-1 rounded-full bg-band">
              <span className={`block h-1 rounded-full ${i === 0 ? "bg-ochre" : "bg-muted-mark"}`} style={{ width: `${(row.rate / max) * 100}%` }} />
            </span>
          </span>
          <span className="tabular-nums text-ink-muted">{formatRate(row.rate)}</span>
        </li>
      ))}
    </ol>
  );
}

function Trend({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-0.5">
      {children}
      <figcaption className="text-[0.6875rem] text-ink-subtle">{caption}</figcaption>
    </figure>
  );
}

export function KpiRow({ view, period, year }: { view: DashboardView; period: string; year: number | null }) {
  const { rate, comparison, topDepartments } = view;
  const yearlyRates = view.yearly.map((p) => p.rate);
  const yearlySevere = view.yearly.map((p) => p.severeShare);
  const yearSpan = `${view.yearly[0]?.year ?? ""}–${view.yearly.at(-1)?.year ?? ""}`;
  const trendSpan = `${view.trend[0]?.year ?? ""}–${view.trend.at(-1)?.year ?? ""}`;
  return (
    <section aria-label="Indicadores" className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
      <Tile delay={0} tone="border-t-accent" wide>
        <Stat
          icon={Users}
          label="Casos atendidos"
          value={<AnimatedNumber value={view.cases} format={(n) => formatInteger(Math.round(n))} />}
          delta={
            comparison && comparison.change !== null ? (
              <Delta change={comparison.change} reference={`${comparison.earlier.year} (${formatMonthRange(comparison.months)})`} />
            ) : undefined
          }
          context={
            comparison ? period : year === null ? `${period}. Elige un año para comparar.` : `${period}. No hay un año anterior para comparar.`
          }
          chart={<Trend caption={`Por mes, ${trendSpan}`}><Sparkline values={view.trend.map((p) => p.cases)} /></Trend>}
        />
      </Tile>
      <Tile delay={60} tone="border-t-blue">
        <Stat
          icon={Activity}
          iconTone="blue"
          label="Casos por 100,000 mujeres"
          value={rate ? <AnimatedNumber value={rate.rate} format={formatRate} /> : "—"}
          comparison={
            !rate ? undefined : rate.nationalRate !== undefined ? `Nacional: ${formatRate(rate.nationalRate)}` : "Tasa nacional"
          }
          context={!rate ? "Elige un año para ver la tasa." : `Equivale a ${formatPerThousand(rate.rate)}.`}
          chart={<Trend caption={`Por año, ${yearSpan}`}><Sparkline values={yearlyRates} color={BLUE} /></Trend>}
        />
      </Tile>
      <Tile delay={120} tone="border-t-signal">
        <Stat
          icon={ShieldAlert}
          iconTone="signal"
          label="Con riesgo severo"
          value={view.severeShare === null ? "—" : <AnimatedNumber value={view.severeShare} format={(n) => formatPercent(n)} />}
          comparison="del total de casos"
          context="Sin aplicar el filtro de riesgo."
          chart={<Trend caption={`Por año, ${yearSpan}`}><Sparkline values={yearlySevere} color={SIGNAL} /></Trend>}
        />
      </Tile>
      <Tile delay={180} tone="border-t-ochre" wide>
        <Stat
          size="text"
          icon={MapPinned}
          iconTone="ochre"
          label="Tasa más alta"
          value={topDepartments[0]?.department ?? "—"}
          comparison={topDepartments[0] ? `${formatRate(topDepartments[0].rate)} por 100,000 mujeres · ${topDepartments[0].year}` : undefined}
          context={topDepartments.length === 0 ? "Sin datos para este filtro." : undefined}
          chart={topDepartments.length > 1 ? <TopThree rows={topDepartments} /> : undefined}
        />
      </Tile>
    </section>
  );
}
