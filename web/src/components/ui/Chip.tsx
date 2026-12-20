import { X } from "lucide-react";

interface ChipProps {
  label: string;
  onRemove?: () => void;
}

export function Chip({ label, onRemove }: ChipProps) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-surface pr-1 pl-2.5 text-xs text-ink">
      {label}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar ${label}`}
          className="grid size-5 place-items-center rounded-full text-ink-subtle hover:bg-page hover:text-ink"
        >
          <X aria-hidden size={12} strokeWidth={2} />
        </button>
      )}
    </span>
  );
}
