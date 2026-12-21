import { cn } from "@/lib/cn";

interface AnnotationListProps {
  items: { marker: string; title: string; note?: string }[];
  className?: string;
}

/** Companion of LineChart annotations that carry a `marker`: keeps the chart itself clean. */
export function AnnotationList({ items, className }: AnnotationListProps) {
  return (
    <ol aria-label="Anotaciones del gráfico" className={cn("flex flex-col gap-2", className)}>
      {items.map((item) => (
        <li key={item.marker} className="flex items-start gap-2.5">
          <span
            aria-hidden
            className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-accent text-caption font-semibold text-ink"
          >
            {item.marker}
          </span>
          <p className="min-w-0 text-body text-ink-muted">
            <span className="sr-only">{item.marker}: </span>
            <span className="font-medium text-ink">{item.title}</span>
            {item.note && <> {item.note}</>}
          </p>
        </li>
      ))}
    </ol>
  );
}
