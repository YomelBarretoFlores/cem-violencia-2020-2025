const LOCALE = "es-PE";
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const monthShort = new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: "UTC" });

export const formatInteger = (value: number) => integer.format(value);

export const formatMonthYear = (year: number, month: number) =>
  `${monthShort.format(new Date(Date.UTC(year, month - 1, 1))).replace(".", "").toLocaleLowerCase(LOCALE)} ${year}`;

export function formatPeriod(monthsByYear: Record<string, readonly number[]>) {
  const years = Object.keys(monthsByYear).map(Number).sort((a, b) => a - b);
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined) throw new Error("No months with data");
  const firstMonth = Math.min(...(monthsByYear[first] ?? []));
  const lastMonth = Math.max(...(monthsByYear[last] ?? []));
  return `${formatMonthYear(first, firstMonth)} – ${formatMonthYear(last, lastMonth)}`;
}

const monthName = (month: number) =>
  monthShort.format(new Date(Date.UTC(2024, month - 1, 1))).replace(".", "").toLocaleLowerCase(LOCALE);

// Contiguous runs collapse to "ene–mar"; runs are joined by commas and a final "y".
export function formatMonthRange(months: readonly number[]) {
  const sorted = [...new Set(months)].sort((a, b) => a - b);
  const runs: string[] = [];
  let start = 0;
  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current !== undefined && previous !== undefined && current === previous + 1) continue;
    const first = sorted[start];
    if (first !== undefined && previous !== undefined) {
      runs.push(first === previous ? monthName(first) : `${monthName(first)}–${monthName(previous)}`);
    }
    start = i;
  }
  const last = runs.pop();
  if (last === undefined) return "";
  return runs.length === 0 ? last : `${runs.join(", ")} y ${last}`;
}

const percent = (digits: number) =>
  new Intl.NumberFormat(LOCALE, { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits });
const rate = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatPercent = (share: number, digits = 0) => percent(digits).format(share);

export const formatRate = (value: number) => rate.format(value);

export function formatChange(change: number) {
  const text = percent(1).format(Math.abs(change));
  if (change > 0) return `+${text}`;
  return change < 0 ? `\u2212${text}` : text;
}
