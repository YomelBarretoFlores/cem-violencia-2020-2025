import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-caption font-semibold tracking-[0.08em] text-accent uppercase", className)}>{children}</p>
  );
}
