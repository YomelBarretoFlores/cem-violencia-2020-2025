import type { Cube } from "@/data/schemas";
import { dimensionPosition, filterRows, selectionFilters, type Selection } from "@/domain";

const HEADER = ["Año", "Mes", "Departamento", "Tipo de violencia", "Nivel de riesgo", "Casos"];
const DIMENSIONS = ["year", "month", "department", "violence_type", "risk_level"] as const;

export function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// BOM so Excel reads UTF-8 accents; CRLF per RFC 4180.
export function selectionCsv(cubeBase: Cube, selection: Selection): string {
  const columns = DIMENSIONS.map((dimension) => ({
    position: dimensionPosition(cubeBase, dimension),
    values: cubeBase.values[dimension] ?? [],
  }));
  const decoded = filterRows(cubeBase, selectionFilters(selection)).map((row) => ({
    labels: columns.map(({ position, values }) => values[row[position] ?? -1] ?? ""),
    cases: row.at(-1) ?? 0,
  }));
  const compare = (a: string | number, b: string | number) =>
    typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "es");
  decoded.sort((a, b) => {
    for (const i of [0, 1, 2, 3, 4]) {
      const order = compare(a.labels[i] ?? "", b.labels[i] ?? "");
      if (order !== 0) return order;
    }
    return 0;
  });
  const lines = [HEADER, ...decoded.map(({ labels, cases }) => [...labels, cases])];
  return `\uFEFF${lines.map((line) => line.map(csvField).join(",")).join("\r\n")}`;
}
