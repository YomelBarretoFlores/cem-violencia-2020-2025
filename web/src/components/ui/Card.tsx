import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface CardProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, description, actions, footer, className, children }: CardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("flex min-w-0 flex-col rounded-card border border-line bg-surface", className)}
    >
      <header className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-semibold leading-5 text-ink">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs leading-4 text-ink-subtle">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </header>
      <div className="min-h-0 flex-1 px-4 pt-3 pb-4">{children}</div>
      {footer && <footer className="border-t border-line px-4 py-2 text-xs text-ink-subtle">{footer}</footer>}
    </section>
  );
}
