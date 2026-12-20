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
