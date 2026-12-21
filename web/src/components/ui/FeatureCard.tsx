import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Kicker } from "./Kicker";

interface FeatureCardProps {
  kicker?: string;
  /** Big serif name of the selected item; also the region name. */
  title: string;
  /** Right-aligned key fact, e.g. "Puesto 3 de 25". */
  fact?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function FeatureCard({ kicker, title, fact, className, children }: FeatureCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("flex min-w-0 animate-rise flex-col gap-3 rounded-card border border-line/80 bg-surface px-4 py-4 shadow-card sm:px-5", className)}
    >
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {kicker && <Kicker>{kicker}</Kicker>}
          <h2 id={titleId} className="font-serif text-title leading-tight font-semibold tracking-tight break-words text-ink italic">
            {title}
          </h2>
        </div>
        {fact && <p className="shrink-0 pb-1 text-right text-body font-medium text-ink-muted tabular-nums">{fact}</p>}
      </header>
      {children}
    </section>
  );
}
