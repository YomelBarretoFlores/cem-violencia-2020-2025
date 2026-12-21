import { cn } from "@/lib/cn";

interface LegendProps {
  items: { label: string; color: string }[];
  className?: string;
}

export function Legend({ items, className }: LegendProps) {
  return (
    <ul aria-label="Leyenda" className={cn("flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
