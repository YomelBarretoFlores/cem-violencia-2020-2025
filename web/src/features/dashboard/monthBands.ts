import type { LineBand } from "@/components/charts/LineChart";

type MonthsByYear = Record<string, readonly number[]>;

const utc = (index: number) => new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));

// Runs of months without records between the first and the last year of the manifest; each band
// ends where data resumes, so the shaded span covers the whole gap the line skips.
export function missingMonthBands(monthsByYear: MonthsByYear, label = "Sin registro"): LineBand[] {
  const years = Object.keys(monthsByYear).map(Number).sort((a, b) => a - b);
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined) return [];
  const bands: LineBand[] = [];
  let runStart: number | null = null;
  for (let index = first * 12; index < (last + 1) * 12; index++) {
    const missing = !(monthsByYear[String(Math.floor(index / 12))]?.includes((index % 12) + 1) ?? false);
    if (missing && runStart === null) runStart = index;
    if (!missing && runStart !== null) {
      bands.push({ from: utc(runStart), to: utc(index), label });
      runStart = null;
    }
  }
  if (runStart !== null) bands.push({ from: utc(runStart), to: utc((last + 1) * 12), label });
  return bands;
}
