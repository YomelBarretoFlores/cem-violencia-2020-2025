// Validated with the dataviz palette validator on SURFACE (see docs/design/research.md).
// Charts use these hex values directly so exported SVG/PDF keep their colors.
import type { RiskLevel } from "@/data/constants";

export const SURFACE = "#fdfcfa";

// Fails all-pairs CVD separation: bars, stacks and lines only, always labeled; never on the map.
export const VIOLENCE_TYPE_COLORS = {
  Psicológica: "#3b6db3",
  Física: "#c5603a",
  Sexual: "#8d58ad",
  "Económica o patrimonial": "#b08a1e",
} as const;

export const RISK_COLORS: Record<RiskLevel, string> = {
  Leve: "#e6c98d",
  Moderado: "#cc8547",
  Severo: "#9c3f22",
};

// Multi-hue sequential (sand to forest), lightness strictly decreasing: OKLab L 0.90, 0.84, 0.73, 0.59, 0.43.
export const MAP_SEQUENTIAL = ["#f0dfa6", "#c3d48f", "#82b77f", "#3f8f6c", "#1f5e45"] as const;

// Traffic-light levels of the department rate. Validated all-pairs for color blindness (worst ΔE 10.6, deutan);
// amber is below 3:1 on the map panel, so the level is always written too (callout, legend, table).
export const RATE_LEVELS = [
  { key: "alta", label: "Tasa alta", color: "#b3372b" },
  { key: "media", label: "Tasa media", color: "#e2ad35" },
  { key: "baja", label: "Tasa baja", color: "#4f9a6a" },
  { key: "pocos", label: "Pocos casos", color: "#d6d0c5" },
] as const;
