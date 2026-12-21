import type { RiskLevel } from "@/data/constants";
import type { Selection, SelectionDomain } from "@/domain";
import { formatMonthRange } from "@/lib/format";

interface FilterFieldsProps {
  idPrefix: string;
  domain: SelectionDomain;
  monthsByYear: Record<string, readonly number[]>;
  selection: Selection;
  onChange: (patch: Partial<Selection>) => void;
}

const ALL = "";

function Field({ id, step, label, value, onChange, options }: {
  id: string;
  step: number;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="flex items-center gap-1.5 text-caption font-medium text-ink">
        <span
          aria-hidden
          className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-caption font-semibold text-accent-strong"
        >
          {step}
        </span>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full min-w-0 rounded-md border border-line-strong bg-surface px-2.5 text-body text-ink lg:h-9"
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

// The four numbered questions; shared by the desktop bar and the mobile drawer.
export function FilterFields({ idPrefix, domain, monthsByYear, selection, onChange }: FilterFieldsProps) {
  const yearLabel = (year: number) => {
    const months = monthsByYear[year] ?? [];
    return months.length < 12 ? `${year} (${formatMonthRange(months)})` : String(year);
  };
  return (
    <>
      <Field
        id={`${idPrefix}-anio`}
        step={1}
        label="¿Qué año?"
        value={selection.year === null ? ALL : String(selection.year)}
        onChange={(value) => onChange({ year: value === ALL ? null : Number(value) })}
        options={[{ value: ALL, label: "Todos los años" }, ...[...domain.years].reverse().map((y) => ({ value: String(y), label: yearLabel(y) }))]}
      />
      <Field
        id={`${idPrefix}-departamento`}
        step={2}
        label="¿Dónde?"
        value={selection.department ?? ALL}
        onChange={(value) => onChange({ department: value || null })}
        options={[{ value: ALL, label: "Todo el país" }, ...domain.departments.map((d) => ({ value: d, label: d }))]}
      />
      <Field
        id={`${idPrefix}-tipo`}
        step={3}
        label="¿Qué tipo de violencia?"
        value={selection.violenceType ?? ALL}
        onChange={(value) => onChange({ violenceType: value || null })}
        options={[{ value: ALL, label: "Todos los tipos" }, ...domain.violenceTypes.map((t) => ({ value: t, label: t }))]}
      />
      <Field
        id={`${idPrefix}-riesgo`}
        step={4}
        label="¿Qué nivel de riesgo?"
        value={selection.risk ?? ALL}
        onChange={(value) => onChange({ risk: (value || null) as RiskLevel | null })}
        options={[{ value: ALL, label: "Todos los niveles" }, ...domain.risks.map((r) => ({ value: r, label: r }))]}
      />
    </>
  );
}
