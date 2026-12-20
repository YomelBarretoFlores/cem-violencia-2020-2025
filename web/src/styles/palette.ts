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
  Leve: "#b3aa9e",
  Moderado: "#7a7064",
  Severo: "#3b352f",
};

export const MAP_SEQUENTIAL = ["#86bfb4", "#5aa497", "#35857a", "#1c665d", "#0d4741"] as const;
