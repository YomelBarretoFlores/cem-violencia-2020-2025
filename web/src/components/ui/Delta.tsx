import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatChange } from "@/lib/format";
import { cn } from "@/lib/cn";

interface DeltaProps {
  /** Fractional change (0.034 = +3.4%). */
  change: number;
  /** What it is compared with, e.g. "2024 (ene–dic)". */
  reference: string;
  className?: string;
}

// Below 1% the change is reported as no relevant variation.
const FLAT = 0.01;

// Meaning is carried by icon and words, never by green/red: an increase in service data is not "good" or "bad".
export function Delta({ change, reference, className }: DeltaProps) {
  const direction = Math.abs(change) < FLAT ? "flat" : change > 0 ? "up" : "down";
  // No icon when flat: a dash next to a minus sign reads as a double negative.
  const Icon = { up: ArrowUpRight, down: ArrowDownRight, flat: null }[direction];
  const word = { up: "Sube", down: "Baja", flat: "Casi igual" }[direction];
  return (
    <span
      data-testid="delta"
      data-direction={direction}
      className={cn(
        "inline-flex items-start gap-1 text-caption",
        direction === "flat" ? "text-ink-muted" : "font-medium text-ink",
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="mt-px size-3.5 shrink-0" strokeWidth={2} />}
      <span>
        <span>{word}</span>: {formatChange(change)} frente a {reference}
      </span>
    </span>
  );
}
