import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const TONES = {
  accent: "bg-accent-soft text-accent",
  signal: "bg-signal-soft text-signal",
  blue: "bg-blue-soft text-blue",
  ochre: "bg-ochre-soft text-ochre",
  neutral: "bg-band text-ink-muted",
} as const;

export function IconChip({ icon: Icon, tone = "accent", className }: { icon: LucideIcon; tone?: keyof typeof TONES; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone], className)}>
      <Icon className="size-4" strokeWidth={2} />
    </span>
  );
}
