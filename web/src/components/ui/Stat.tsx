import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconChip } from "./IconChip";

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
  icon?: LucideIcon;
  iconTone?: "accent" | "signal" | "blue" | "ochre" | "neutral";
  /** Small chart under the figures, e.g. a <Sparkline />. */
  chart?: ReactNode;
  /** "display": serif number that never wraps (default). "text": serif name that may wrap. */
  size?: "display" | "text";
  className?: string;
}

export function Stat({ label, value, unit, delta, comparison, context, icon, iconTone, chart, size = "display", className }: StatProps) {
  return (
    <dl className={cn("flex min-w-0 flex-col gap-1", className)}>
      <dt className="mb-1 flex items-center gap-2.5 text-caption font-semibold tracking-[0.07em] text-ink-muted uppercase">
        {icon && <IconChip icon={icon} tone={iconTone} />}
        {label}
      </dt>
      {size === "display" ? (
        <dd data-display className="display-number text-ink">
          {value}
          {unit && <span className="ml-1.5 font-sans text-body font-medium tracking-normal text-ink-subtle">{unit}</span>}
        </dd>
      ) : (
        <dd className="font-serif text-finding font-semibold tracking-tight break-words text-ink italic">{value}</dd>
      )}
      {delta && <dd>{delta}</dd>}
      {comparison && <dd className="text-caption text-ink-muted">{comparison}</dd>}
      {context && <dd className="text-caption text-ink-subtle">{context}</dd>}
      {chart && <dd className="mt-auto pt-2">{chart}</dd>}
    </dl>
  );
}
