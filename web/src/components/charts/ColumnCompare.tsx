import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ACCENT, MUTED } from "./theme";

interface ColumnCompareProps {
  items: { label: string; value: number }[];
  formatValue: (v: number) => string;
  ariaLabel: string;
  /** Label of the focal column. Default: the largest; `null` mutes all. */
  highlight?: string | null;
  /** Metric switch, rendered as a segmented control above the columns. */
  tabs?: { id: string; label: string }[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  tabsLabel?: string;
  /** Height of the plot area in px. */
  height?: number;
}

export function ColumnCompare({
  items,
  formatValue,
  ariaLabel,
  highlight,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel = "Métrica",
  height = 160,
}: ColumnCompareProps) {
  const max = Math.max(0, ...items.map((i) => i.value)) || 1;
  const focal = highlight === undefined ? items.find((i) => i.value === max)?.label : highlight;
  return (
    <div className="flex flex-col gap-3">
      {tabs && tabs.length > 1 && onTabChange && (
        <SegmentedControl ariaLabel={tabsLabel} options={tabs} value={activeTab ?? tabs[0]?.id ?? ""} onChange={onTabChange} />
      )}
      <ul aria-label={ariaLabel} className="flex items-end gap-2 sm:gap-4">
        {items.map((item) => (
          <li key={item.label} data-label={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span
              className={`text-caption whitespace-nowrap text-ink tabular-nums ${item.label === focal ? "font-semibold" : "font-medium"}`}
            >
              {formatValue(item.value)}
            </span>
            <div className="flex w-full items-end justify-center" style={{ height }} aria-hidden>
              <div
                data-column
                className="chart-grow w-full max-w-16 rounded-full transition-[height,background-color] duration-500 ease-out"
                style={{
                  height: `${Math.max(1, (item.value / max) * 100)}%`,
                  backgroundColor: item.label === focal ? ACCENT : MUTED,
                }}
              />
            </div>
            <span className="text-center text-caption leading-4 break-words text-ink-muted">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
