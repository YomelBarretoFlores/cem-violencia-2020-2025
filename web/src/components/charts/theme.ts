// Hex copies of the Tailwind tokens so exported SVG/PDF keeps its colors.
export const GRID = "#e4dfd6";
export const AXIS_TEXT = "#6b645b";
export const INK = "#1f1c18";
export const ACCENT = "#1c665d";
// Warm highlight for markers and the selected map area (4.99:1 on white).
export const SIGNAL = "#b4532a";
export const SURFACE = "#fdfcfa";
export const TRACK = "#efece6";
export const BAND = "#e7efed";
// Muted mark for non-focal bars/columns (the validated "risk low" tone), and the neutral band fill.
export const MUTED = "#b3aa9e";
export const NEUTRAL_BAND = "#efece6";

const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
};

// Direct labels on a fill take whichever of ink/white contrasts more.
export function textOn(fill: string): string {
  const l = luminance(fill);
  const onWhite = 1.05 / (l + 0.05);
  const onInk = (l + 0.05) / (luminance(INK) + 0.05);
  return onWhite >= onInk ? "#ffffff" : INK;
}
