import { ACCENT } from "./theme";

const ACCENT_STRONG = "#0d4741";

interface BarListProps {
  items: { label: string; value: number; note?: string }[];
  formatValue: (v: number) => string;
  ariaLabel: string;
  maxItems?: number;
  highlight?: string | null;
  onSelect?: (label: string) => void;
}

export function BarList({ items, formatValue, ariaLabel, maxItems, highlight, onSelect }: BarListProps) {
  const sorted = [...items].sort((a, b) => b.value - a.value).slice(0, maxItems);
  const max = sorted[0]?.value || 1;
  return (
    <ul aria-label={ariaLabel} className="flex flex-col gap-2">
      {sorted.map((item) => {
        const isHighlighted = item.label === highlight;
        const content = (
          <>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className={`min-w-0 break-words text-ink ${isHighlighted ? "font-semibold" : ""}`} title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 font-medium tabular-nums text-ink">{formatValue(item.value)}</span>
            </div>
            <div className="mt-1 h-2 rounded-r bg-page" aria-hidden>
              <div
                className="h-full rounded-r"
                style={{
                  width: `${Math.max(0, (item.value / max) * 100)}%`,
                  backgroundColor: isHighlighted ? ACCENT_STRONG : ACCENT,
                }}
              />
            </div>
            {item.note && <p className="mt-0.5 text-xs text-ink-subtle">{item.note}</p>}
          </>
        );
        return (
          <li key={item.label} data-label={item.label} className="min-w-0">
            {onSelect ? (
              <button
                type="button"
                aria-pressed={isHighlighted}
                onClick={() => onSelect(item.label)}
                className="block w-full cursor-pointer rounded px-1 py-0.5 text-left hover:bg-page aria-pressed:bg-accent-soft"
              >
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
