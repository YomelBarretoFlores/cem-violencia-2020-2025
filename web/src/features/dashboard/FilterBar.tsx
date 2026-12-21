import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import type { RiskLevel } from "@/data/constants";
import { defaultSelection, type Selection, type SelectionDomain } from "@/domain";
import { formatMonthRange } from "@/lib/format";

interface FilterBarProps {
  domain: SelectionDomain;
  monthsByYear: Record<string, readonly number[]>;
  selection: Selection;
  onChange: (patch: Partial<Selection>) => void;
  onReset: () => void;
}

const ALL = "";

function Field({ id, label, value, onChange, options }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-ink-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full min-w-0 rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FilterBar({ domain, monthsByYear, selection, onChange, onReset }: FilterBarProps) {
  const initial = defaultSelection(domain);
  const yearLabel = (year: number) => {
    const months = monthsByYear[year] ?? [];
    return months.length < 12 ? `${year} (${formatMonthRange(months)})` : String(year);
  };
  const chips: { label: string; clear: Partial<Selection> }[] = [];
  if (selection.department) chips.push({ label: selection.department, clear: { department: null } });
  if (selection.violenceType)
    chips.push({ label: `Violencia ${selection.violenceType.toLocaleLowerCase("es")}`, clear: { violenceType: null } });
  if (selection.risk) chips.push({ label: `Riesgo ${selection.risk.toLocaleLowerCase("es")}`, clear: { risk: null } });
  const isDefault =
    selection.year === initial.year && !selection.department && !selection.violenceType && !selection.risk;

  return (
    <section aria-label="Filtros" className="rounded-card border border-line bg-surface p-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end">
        <Field
          id="filtro-anio"
          label="Año"
          value={selection.year === null ? ALL : String(selection.year)}
          onChange={(value) => onChange({ year: value === ALL ? null : Number(value) })}
          options={[{ value: ALL, label: "Todos los años" }, ...[...domain.years].reverse().map((y) => ({ value: String(y), label: yearLabel(y) }))]}
        />
        <Field
          id="filtro-departamento"
          label="Departamento"
          value={selection.department ?? ALL}
          onChange={(value) => onChange({ department: value || null })}
          options={[{ value: ALL, label: "Todo el país" }, ...domain.departments.map((d) => ({ value: d, label: d }))]}
        />
        <Field
          id="filtro-tipo"
          label="Tipo de violencia"
          value={selection.violenceType ?? ALL}
          onChange={(value) => onChange({ violenceType: value || null })}
          options={[{ value: ALL, label: "Todos los tipos" }, ...domain.violenceTypes.map((t) => ({ value: t, label: t }))]}
        />
        <Field
          id="filtro-riesgo"
          label="Nivel de riesgo"
          value={selection.risk ?? ALL}
          onChange={(value) => onChange({ risk: (value || null) as RiskLevel | null })}
          options={[{ value: ALL, label: "Todos los niveles" }, ...domain.risks.map((r) => ({ value: r, label: r }))]}
        />
        <Button variant="ghost" onClick={onReset} disabled={isDefault} className="col-span-2 lg:col-span-1">
          <RotateCcw aria-hidden size={14} />
          Restablecer
        </Button>
      </div>
      {chips.length > 0 && (
        <ul aria-label="Filtros activos" className="mt-3 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <li key={chip.label}>
              <Chip label={chip.label} onRemove={() => onChange(chip.clear)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
