import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { defaultSelection, type Selection, type SelectionDomain } from "@/domain";
import { FilterDrawer } from "./FilterDrawer";
import { FilterFields } from "./FilterFields";
import { activeFilters } from "./filters";

interface FilterBarProps {
  domain: SelectionDomain;
  monthsByYear: Record<string, readonly number[]>;
  selection: Selection;
  onChange: (patch: Partial<Selection>) => void;
  onReset: () => void;
}

// From lg: the four questions in a compact bar. Below: a "Filtros" button that opens the drawer,
// with the active filters always visible beside it as chips.
export function FilterBar({ domain, monthsByYear, selection, onChange, onReset }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  // Safari does not focus a button on click, so the opener is remembered explicitly.
  const opener = useRef<HTMLElement | null>(null);
  const initial = defaultSelection(domain);
  const active = activeFilters(selection, initial);

  return (
    <section aria-label="Filtros" className="rounded-card border border-line/80 bg-surface/95 p-2.5 shadow-card backdrop-blur lg:p-3">
      <div className="hidden lg:grid lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end lg:gap-3">
        <FilterFields idPrefix="filtro" domain={domain} monthsByYear={monthsByYear} selection={selection} onChange={onChange} />
        <Button variant="ghost" onClick={onReset} disabled={active.length === 0}>
          <RotateCcw aria-hidden size={14} />
          Restablecer
        </Button>
      </div>
      <div className={`flex flex-wrap items-center gap-2 ${active.length > 0 ? "lg:mt-3" : ""}`}>
        <Button
          className="lg:hidden"
          aria-haspopup="dialog"
          aria-label={active.length > 0 ? `Filtros, ${active.length} ${active.length === 1 ? "activo" : "activos"}` : "Filtros"}
          onClick={(event) => {
            opener.current = event.currentTarget;
            setOpen(true);
          }}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Filtros
          {active.length > 0 && (
            <span aria-hidden className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-caption font-semibold text-white">
              {active.length}
            </span>
          )}
        </Button>
        {active.length > 0 && (
          <ul aria-label="Filtros activos" className="flex flex-wrap gap-1.5">
            {active.map((filter) => (
              <li key={filter.label}>
                <Chip label={filter.label} onRemove={() => onChange(filter.clear)} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && (
        <FilterDrawer
          domain={domain}
          monthsByYear={monthsByYear}
          selection={selection}
          returnFocusTo={opener}
          onApply={(next) => {
            onChange(next);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
