const decimal = (digits: number) =>
  new Intl.NumberFormat("es-PE", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatDecimal = (value: number, digits = 3) => decimal(digits).format(value);

// The pipeline stores underflowed p-values as 0: show the bound instead of a false zero.
export const formatPValue = (p: number) => (p < 0.001 ? "< 0.001" : formatDecimal(p, 3));

export const formatInterval = (low: number, high: number, digits = 3) =>
  `[${formatDecimal(low, digits)}; ${formatDecimal(high, digits)}]`;

export const EFFECT_LABEL = { negligible: "despreciable", small: "pequeño", medium: "mediano", large: "grande" } as const;
