import { Legend } from "@/components/charts";
import { formatChange, formatInteger } from "@/lib/format";

interface TypeBarsProps {
  rows: { type: string; earlier: number; later: number; change: number | null }[];
  years: [number, number];
  colors: [string, string];
  ariaLabel: string;
}

// Values sit outside the bars so text never depends on the fill color for contrast.
export function TypeBars({ rows, years, colors, ariaLabel }: TypeBarsProps) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.earlier, r.later]));
  return (
    <div className="flex flex-col gap-3">
      <Legend items={years.map((year, i) => ({ label: String(year), color: colors[i] ?? "#6b645b" }))} />
      <ul aria-label={ariaLabel} className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.type} data-type={row.type} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="min-w-0 break-words font-medium text-ink">{row.type}</span>
              <span className="shrink-0 text-ink-muted">{row.change === null ? "Sin base de comparación" : formatChange(row.change)}</span>
            </div>
            {([row.earlier, row.later] as const).map((value, i) => (
              <div key={years[i]} className="mt-1 grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-xs">
                <span className="text-ink-muted tabular-nums">{years[i]}</span>
                <div className="h-2 rounded-r bg-page" aria-hidden>
                  <div className="h-full rounded-r" style={{ width: `${(value / max) * 100}%`, backgroundColor: colors[i] }} />
                </div>
                <span className="text-right font-medium tabular-nums text-ink">{formatInteger(value)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
