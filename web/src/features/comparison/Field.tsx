import { Select } from "@/components/ui/Select";

export interface FieldOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FieldOption[];
  disabled?: boolean;
}

export function Field({ id, label, value, onChange, options, disabled }: FieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label id={`${id}-label`} htmlFor={id} className="text-xs font-medium text-ink-muted">
        {label}
      </label>
      <Select
        id={id}
        labelledBy={`${id}-label`}
        value={value}
        onChange={onChange}
        options={options}
        disabled={disabled}
        size="sm"
      />
    </div>
  );
}
