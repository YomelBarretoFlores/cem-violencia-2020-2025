import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { FindingHeading } from "./FindingHeading";
import { Kicker } from "./Kicker";

interface CardProps {
  title: string;
  /** Small label above the title. */
  kicker?: string;
  /** Style the title as a serif finding headline instead of a plain label. */
  finding?: boolean;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  /** Cards sit under page section headings (h2), so they default to h3. */
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
  children: ReactNode;
}

export function Card({ title, kicker, finding, description, actions, footer, headingLevel = "h3", className, children }: CardProps) {
  const Heading = headingLevel;
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("flex min-w-0 flex-col rounded-card border border-line bg-surface", className)}
    >
      <header className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          {finding ? (
            <FindingHeading as={headingLevel} size="finding" id={titleId} kicker={kicker} title={title} />
          ) : (
            <>
              {kicker && <Kicker>{kicker}</Kicker>}
              <Heading id={titleId} className="text-body leading-5 font-semibold text-ink">
                {title}
              </Heading>
            </>
          )}
          {description && <p className="mt-0.5 text-caption text-ink-subtle">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </header>
      <div className="min-h-0 flex-1 px-4 pt-3 pb-4">{children}</div>
      {footer && <footer className="border-t border-line px-4 py-2 text-xs text-ink-subtle">{footer}</footer>}
    </section>
  );
}
