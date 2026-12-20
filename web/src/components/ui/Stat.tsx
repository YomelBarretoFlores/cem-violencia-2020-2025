import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface StatProps {
  label: string;
  value: ReactNode;
  context?: ReactNode;
  className?: string;
}

export function Stat({ label, value, context, className }: StatProps) {
  return (
    <dl className={cn("flex flex-col gap-1", className)}>
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="text-2xl font-semibold leading-tight tracking-tight text-ink tabular-nums">{value}</dd>
      {context && <dd className="text-xs text-ink-subtle">{context}</dd>}
    </dl>
  );
}
