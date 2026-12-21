import type { ReactNode } from "react";

/** Marks a key number inside a lead sentence. */
export function Emphasis({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink tabular-nums">{children}</strong>;
}
