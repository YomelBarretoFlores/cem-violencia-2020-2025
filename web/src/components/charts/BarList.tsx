import { ACCENT } from "./theme";

interface BarListProps {
  items: { label: string; value: number; note?: string }[];
  formatValue: (v: number) => string;
  ariaLabel: string;
  maxItems?: number;
}

export function BarList({ items, formatValue, ariaLabel, maxItems }: BarListProps) {
  const sorted = [...items].sort((a, b) => b.value - a.value).slice(0, maxItems);
  const max = sorted[0]?.value || 1;
  return (
    <ul aria-label={ariaLabel} className="flex flex-col gap-2">
      {sorted.map((item) => (
        <li key={item.label} data-label={item.label} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="min-w-0 break-words text-ink" title={item.label}>
              {item.label}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink">{formatValue(item.value)}</span>
          </div>
          <div className="mt-1 h-2 rounded-r bg-page" aria-hidden>
            <div
              className="h-full rounded-r"
              style={{ width: `${Math.max(0, (item.value / max) * 100)}%`, backgroundColor: ACCENT }}
            />
          </div>
          {item.note && <p className="mt-0.5 text-xs text-ink-subtle">{item.note}</p>}
        </li>
      ))}
    </ul>
  );
}
