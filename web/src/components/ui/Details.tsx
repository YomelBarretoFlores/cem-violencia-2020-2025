import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DetailsProps {
  summary: string;
  children: ReactNode;
  className?: string;
}

/** Closed-by-default disclosure for definitions and caveats. */
export function Details({ summary, children, className }: DetailsProps) {
  return (
    <details className={cn("group rounded-md border border-line bg-surface text-body", className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-medium text-ink [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-subtle transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-3 py-2 text-ink-muted">{children}</div>
    </details>
  );
}
