import { formatInteger, formatPercent } from "@/lib/format";
import { formatDecimal, formatPValue, EFFECT_LABEL } from "./format";
import type { EffectLabel } from "@/data/schemas";

// Column formatters for DataTable, which hands each cell over as unknown.
export const int = (v: unknown) => formatInteger(Number(v));
export const dec = (digits: number) => (v: unknown) => formatDecimal(Number(v), digits);
export const pct = (digits: number) => (v: unknown) => formatPercent(Number(v), digits);
export const pval = (v: unknown) => formatPValue(Number(v));
export const orDash = (format: (v: unknown) => string) => (v: unknown) => (v === null || v === undefined ? "—" : format(v));
export const effect = (v: unknown) => EFFECT_LABEL[v as EffectLabel];
