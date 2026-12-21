import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Kicker } from "./Kicker";

interface FindingHeadingProps {
  kicker?: string;
  title: ReactNode;
  /** Short paragraph under the headline; wrap key numbers in <Emphasis>. */
  lead?: ReactNode;
  as?: "h1" | "h2" | "h3" | "h4";
  /** "title" for sections and the page, "finding" for card headlines. */
  size?: "title" | "finding";
  id?: string;
  className?: string;
}

const sizes = { title: "text-title", finding: "text-finding" } as const;

export function FindingHeading({ kicker, title, lead, as: Tag = "h2", size = "title", id, className }: FindingHeadingProps) {
  return (
    <header className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {kicker && <Kicker>{kicker}</Kicker>}
      <Tag id={id} className={cn("font-serif font-semibold tracking-tight text-balance text-ink", sizes[size])}>
        {title}
      </Tag>
      {lead && <p className="max-w-prose text-body text-ink-muted">{lead}</p>}
    </header>
  );
}
