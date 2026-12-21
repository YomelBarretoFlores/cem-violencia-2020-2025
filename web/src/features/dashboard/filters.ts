import type { Selection } from "@/domain";

export interface ActiveFilter {
  label: string;
  clear: Partial<Selection>;
}

// Chips and the count on the mobile button: only what differs from the default selection.
export function activeFilters(selection: Selection, initial: Selection): ActiveFilter[] {
  const filters: ActiveFilter[] = [];
  if (selection.year !== initial.year)
    filters.push({ label: selection.year === null ? "Todos los años" : String(selection.year), clear: { year: initial.year } });
  if (selection.department) filters.push({ label: selection.department, clear: { department: null } });
  if (selection.violenceType)
    filters.push({ label: `Violencia ${selection.violenceType.toLocaleLowerCase("es")}`, clear: { violenceType: null } });
  if (selection.risk) filters.push({ label: `Riesgo ${selection.risk.toLocaleLowerCase("es")}`, clear: { risk: null } });
  return filters;
}
