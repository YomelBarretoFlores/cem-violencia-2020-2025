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
  /** On phones, show each row as a card of "column: value" lines instead of squeezing the columns. */
  stack?: boolean;
}

export function DataTable({ caption, columns, rows, stack = false }: DataTableProps) {
  // Explicit roles keep table semantics when the stacked layout changes the CSS display.
  const role = (r: string) => (stack ? { role: r } : {});
  return (
    <div className="max-w-full overflow-x-auto" tabIndex={0} role="group" aria-label={`Tabla: ${caption}`}>
      <table {...role("table")} className={cn("w-full border-collapse text-[13px] text-ink", stack && "table-stack")}>
        <caption className="sr-only">{caption}</caption>
        <thead {...role("rowgroup")}>
          <tr {...role("row")} className="border-b border-line-strong">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                {...role("columnheader")}
                className={cn("px-2 py-1.5 font-medium text-ink-muted", c.align === "right" ? "text-right" : "text-left")}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody {...role("rowgroup")}>
          {rows.map((row, i) => (
            <tr key={i} {...role("row")} className="border-b border-line last:border-0">
              {columns.map((c) => {
                const v = row[c.key];
                return (
                  <td key={c.key} {...role("cell")} data-label={c.label} className={cn("px-2 py-1.5", c.align === "right" && "text-right tabular-nums")}>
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
