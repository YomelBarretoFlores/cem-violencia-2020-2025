import { Select } from "@/components/ui/Select";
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

function Field({ id, label, value, onChange, options }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label id={`${id}-label`} htmlFor={id} className="text-caption font-semibold tracking-[0.04em] text-ink-muted uppercase">
        {label}
      </label>
      <Select
        id={id}
        labelledBy={`${id}-label`}
        value={value}
        onChange={onChange}
        options={options}
      />
    </div>
  );
}

// The four filters with formal labels; shared by the desktop bar and the mobile drawer.
export function FilterFields({ idPrefix, domain, monthsByYear, selection, onChange }: FilterFieldsProps) {
  const yearLabel = (year: number) => {
    const months = monthsByYear[year] ?? [];
    return months.length < 12 ? `${year} (${formatMonthRange(months)})` : String(year);
  };
  return (
    <>
      <Field
        id={`${idPrefix}-anio`}
        label="Año de atención"
        value={selection.year === null ? ALL : String(selection.year)}
        onChange={(value) => onChange({ year: value === ALL ? null : Number(value) })}
        options={[{ value: ALL, label: "Todos los años" }, ...[...domain.years].reverse().map((y) => ({ value: String(y), label: yearLabel(y) }))]}
      />
      <Field
        id={`${idPrefix}-departamento`}
        label="Departamento"
        value={selection.department ?? ALL}
        onChange={(value) => onChange({ department: value || null })}
        options={[{ value: ALL, label: "Todo el país" }, ...domain.departments.map((d) => ({ value: d, label: d }))]}
      />
      <Field
        id={`${idPrefix}-tipo`}
        label="Tipo de violencia"
        value={selection.violenceType ?? ALL}
        onChange={(value) => onChange({ violenceType: value || null })}
        options={[{ value: ALL, label: "Todos los tipos" }, ...domain.violenceTypes.map((t) => ({ value: t, label: t }))]}
      />
      <Field
        id={`${idPrefix}-riesgo`}
        label="Nivel de riesgo"
        value={selection.risk ?? ALL}
        onChange={(value) => onChange({ risk: (value || null) as RiskLevel | null })}
        options={[{ value: ALL, label: "Todos los niveles" }, ...domain.risks.map((r) => ({ value: r, label: r }))]}
      />
    </>
  );
}
