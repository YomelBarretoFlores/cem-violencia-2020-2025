import { cn } from "@/lib/cn";

interface SkeletonProps {
  minHeight?: number | string;
  label?: string;
  className?: string;
}

// Pulse (opacity only) and only when motion is allowed; no gradients.
export function Skeleton({ minHeight = 120, label = "Cargando", className }: SkeletonProps) {
  return (
    <div
      data-testid="skeleton"
      role="status"
      aria-busy="true"
      aria-label={label}
      style={{ minHeight }}
      className={cn("w-full rounded-md bg-line/70 motion-safe:animate-pulse", className)}
    />
  );
}
