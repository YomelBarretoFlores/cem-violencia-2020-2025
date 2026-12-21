import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface StatProps {
  label: string;
  value: ReactNode;
  /** Smaller text after the number, e.g. "por 100 mil". */
  unit?: string;
  /** Signed change; pass a <Delta />. */
  delta?: ReactNode;
  /** Reference line, e.g. "Nacional: 818.3". */
  comparison?: ReactNode;
  context?: ReactNode;
  /** "display": serif number that never wraps (default). "text": serif name that may wrap. */
  size?: "display" | "text";
  className?: string;
}

export function Stat({ label, value, unit, delta, comparison, context, size = "display", className }: StatProps) {
  return (
    <dl className={cn("flex min-w-0 flex-col gap-1", className)}>
      <dt className="text-caption font-medium tracking-[0.06em] text-ink-muted uppercase">{label}</dt>
      {size === "display" ? (
        <dd data-display className="display-number text-ink">
          {value}
          {unit && <span className="ml-1.5 font-sans text-caption font-normal tracking-normal text-ink-subtle">{unit}</span>}
        </dd>
      ) : (
        <dd className="font-serif text-finding font-semibold tracking-tight break-words text-ink">{value}</dd>
      )}
      {delta && <dd>{delta}</dd>}
      {comparison && <dd className="text-caption text-ink-muted">{comparison}</dd>}
      {context && <dd className="text-caption text-ink-subtle">{context}</dd>}
    </dl>
  );
}
