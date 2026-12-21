import { X } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/Button";
import { defaultSelection, type Selection, type SelectionDomain } from "@/domain";
import { FilterFields } from "./FilterFields";

interface FilterDrawerProps {
  domain: SelectionDomain;
  monthsByYear: Record<string, readonly number[]>;
  selection: Selection;
  returnFocusTo: RefObject<HTMLElement | null>;
  onApply: (selection: Selection) => void;
  onClose: () => void;
}

const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Bottom sheet on small screens. Edits stay in a draft until "Aplicar".
export function FilterDrawer({ domain, monthsByYear, selection, returnFocusTo, onApply, onClose }: FilterDrawerProps) {
  const [draft, setDraft] = useState(selection);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = returnFocusTo.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>("select")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      target?.focus();
    };
  }, [returnFocusTo]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...(dialog.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const [first] = items;
    const last = items.at(-1);
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialog.current?.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.current?.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filtros-titulo"
        onKeyDown={onKeyDown}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-card border border-line bg-surface shadow-lg"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="filtros-titulo" className="font-serif text-heading font-semibold text-ink">
            Filtros
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar">
            <X aria-hidden className="size-4" />
          </Button>
        </header>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 py-4">
          <FilterFields
            idPrefix="filtro-m"
            domain={domain}
            monthsByYear={monthsByYear}
            selection={draft}
            onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          />
        </div>
        <footer className="flex gap-2 border-t border-line px-4 py-3">
          <Button variant="ghost" className="flex-1" onClick={() => setDraft(defaultSelection(domain))}>
            Restablecer
          </Button>
          <Button variant="primary" className="flex-1" onClick={() => onApply(draft)}>
            Aplicar
          </Button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
