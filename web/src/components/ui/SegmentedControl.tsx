import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

interface SegmentedControlProps {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  className?: string;
}

export function SegmentedControl({ options, value, onChange, ariaLabel, className }: SegmentedControlProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeIndex = Math.max(0, options.findIndex((o) => o.id === value));

  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = options[(activeIndex + step + options.length) % options.length];
    if (!next) return;
    onChange(next.id);
    refs.current[next.id]?.focus();
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cn("inline-flex max-w-full flex-wrap rounded-md border border-line-strong bg-page p-0.5", className)}
    >
      {options.map((option, i) => (
        <button
          key={option.id}
          ref={(el) => {
            refs.current[option.id] = el;
          }}
          type="button"
          aria-pressed={option.id === value}
          tabIndex={i === activeIndex ? 0 : -1}
          onClick={() => onChange(option.id)}
          className="h-7 rounded px-3 text-caption font-medium text-ink-muted hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_0_0_1px_var(--color-line-strong)]"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
