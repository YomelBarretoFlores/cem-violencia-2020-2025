import { useState } from "react";
import { ACCENT, MUTED, TRACK } from "./theme";

const ACCENT_STRONG = "#1f4d39";

interface BarListProps {
  items: { label: string; value: number; note?: string; color?: string }[];
  formatValue: (v: number) => string;
  ariaLabel: string;
  maxItems?: number;
  highlight?: string | null;
  onSelect?: (label: string) => void;
  /**
   * Which bar gets the accent; the rest are muted. Omit for the legacy look (all accent).
   * "first": the largest. "highlight": the `highlight` label. "none": all muted.
   */
  accent?: "first" | "highlight" | "none";
  /** Show only the top N with a "Ver todas (N)" toggle. */
  limit?: number;
}

function barColor(accent: BarListProps["accent"], isFirst: boolean, isHighlighted: boolean) {
  if (accent === undefined) return isHighlighted ? ACCENT_STRONG : ACCENT;
  const focal = accent === "first" ? isFirst : accent === "highlight" ? isHighlighted : false;
  return focal ? ACCENT : MUTED;
}

export function BarList({ items, formatValue, ariaLabel, maxItems, highlight, onSelect, accent, limit }: BarListProps) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...items].sort((a, b) => b.value - a.value).slice(0, maxItems);
  const max = sorted[0]?.value || 1;
  const collapsible = limit !== undefined && sorted.length > limit;
  let visible = collapsible && !expanded ? sorted.slice(0, limit) : sorted;
  // A selected row never disappears behind the toggle.
  const hidden = highlight ? sorted.find((i) => i.label === highlight) : undefined;
  if (collapsible && !expanded && hidden && !visible.includes(hidden)) visible = [...visible, hidden];

  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={ariaLabel} className="flex flex-col gap-2">
        {visible.map((item) => {
          const isHighlighted = item.label === highlight;
          const content = (
            <>
              <span className={`block min-w-0 break-words text-caption text-ink ${isHighlighted ? "font-semibold" : ""}`} title={item.label}>
                {item.label}
              </span>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
                  <div
                    data-bar
                    className="chart-grow h-full rounded-full transition-[width,background-color] duration-500 ease-out"
                    style={{
                      width: `${Math.max(0, item.value / max) * 100}%`,
                      backgroundColor: item.color ?? barColor(accent, item === sorted[0], isHighlighted),
                    }}
                  />
                </div>
                <span className="w-[4.5rem] shrink-0 text-caption font-medium whitespace-nowrap text-ink tabular-nums">{formatValue(item.value)}</span>
              </div>
              {item.note && <p className="mt-0.5 text-caption text-ink-subtle">{item.note}</p>}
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
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="self-start rounded px-1 text-caption font-medium text-accent underline underline-offset-2 hover:text-accent-strong"
        >
          {expanded ? "Ver menos" : `Ver todas (${sorted.length})`}
        </button>
      )}
    </div>
  );
}
