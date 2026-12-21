import { cn } from "@/lib/cn";

interface Column {
  key: string;
  label: string;
  align?: "left" | "right";
  format?: (v: unknown) => string;
}

interface DataTableProps {
  caption: string;
  columns: Column[];
  rows: Record<string, unknown>[];
}

export function DataTable({ caption, columns, rows }: DataTableProps) {
  return (
    <div className="max-w-full overflow-x-auto" tabIndex={0} role="group" aria-label={`Tabla: ${caption}`}>
      <table className="w-full border-collapse text-[13px] text-ink">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line-strong">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn("px-2 py-1.5 font-medium text-ink-muted", c.align === "right" ? "text-right" : "text-left")}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {columns.map((c) => {
                const v = row[c.key];
                return (
                  <td key={c.key} className={cn("px-2 py-1.5", c.align === "right" && "text-right tabular-nums")}>
                    {c.format ? c.format(v) : String(v ?? "")}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
