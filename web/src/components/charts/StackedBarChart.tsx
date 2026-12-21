import { useRef, useState } from "react";
import { Legend } from "./Legend";
import { textOn } from "./theme";
import { useElementWidth } from "./useElementWidth";

interface StackedBarChartProps {
  categories: { label: string; values: Record<string, number> }[];
  keys: { key: string; label: string; color: string }[];
  formatValue: (v: number) => string;
  ariaLabel: string;
  mode?: "share" | "count";
}

const MIN_LABEL_PX = 36;
// Label (6.5rem) + total (3.5rem) columns and gaps.
const SIDE_PX = 104 + 56 + 16;

const pct = (n: number) => `${new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 }).format(n)} %`;

export function StackedBarChart({ categories, keys, formatValue, ariaLabel, mode = "share" }: StackedBarChartProps) {
  const ref = useRef<HTMLElement>(null);
  const width = useElementWidth(ref);
  const [active, setActive] = useState("");
  const trackPx = Math.max(60, width - SIDE_PX);
  const totals = categories.map((c) => keys.reduce((s, k) => s + (c.values[k.key] ?? 0), 0));
  const maxTotal = Math.max(1, ...totals);

  return (
    <figure ref={ref} aria-label={ariaLabel} className="m-0 flex flex-col gap-3">
      <Legend items={keys.map((k) => ({ label: k.label, color: k.color }))} />
      <div className="flex flex-col gap-2">
        {categories.map((cat, ci) => {
          const total = totals[ci] ?? 0;
          const scaleBase = mode === "share" ? total : maxTotal;
          const present = keys.filter((k) => (cat.values[k.key] ?? 0) > 0);
          return (
            <div
              key={cat.label}
              data-category={cat.label}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs"
            >
              <span className="min-w-0 break-words text-ink" title={cat.label}>
                {cat.label}
              </span>
              {total === 0 ? (
                <span className="text-ink-subtle">Sin datos</span>
              ) : (
                <div className="flex h-6 min-w-0 gap-0.5 overflow-hidden rounded bg-surface">
                  {present.map((k, i) => {
                    const v = cat.values[k.key] ?? 0;
                    const share = (v / total) * 100;
                    const w = (v / scaleBase) * 100;
                                    const text = `${cat.label}, ${k.label}: ${formatValue(v)} (${pct(share)})`;
                    return (
                      <div
                        key={k.key}
                        role="img"
                        tabIndex={0}
                        aria-label={text}
                        data-key={k.key}
                        data-share={share}
                        title={text}
                        onFocus={() => setActive(text)}
                        onBlur={() => setActive("")}
                        onMouseEnter={() => setActive(text)}
                        onMouseLeave={() => setActive("")}
                        className="flex shrink-0 items-center justify-center text-[11px] font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
                        style={{
                          width: `${w}%`,
                          backgroundColor: k.color,
                          color: textOn(k.color),
                          borderTopLeftRadius: i === 0 ? 4 : 0,
                          borderBottomLeftRadius: i === 0 ? 4 : 0,
                          borderTopRightRadius: i === present.length - 1 ? 4 : 0,
                          borderBottomRightRadius: i === present.length - 1 ? 4 : 0,
                        }}
                      >
                        {(w / 100) * trackPx >= MIN_LABEL_PX && <span aria-hidden>{pct(share)}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
              <span className="text-right tabular-nums text-ink-muted">{formatValue(total)}</span>
            </div>
          );
        })}
      </div>
      <p role="status" className="min-h-4 text-xs text-ink-muted">
        {active}
      </p>
    </figure>
  );
}
