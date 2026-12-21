export const SITE = {
  title: "Violencia contra las mujeres en el Perú",
  subtitle: "Casos atendidos por los Centros Emergencia Mujer (CEM)",
  description:
    "Casos de violencia contra las mujeres atendidos por los Centros Emergencia Mujer del Perú, 2020–2025: cifras, mapa y comparaciones por año y departamento.",
} as const;

// Pages are added here as each section ships.
export const NAVIGATION = [
  { href: "/", label: "Panel" },
  { href: "/comparar", label: "Comparar" },
] as const;

export const HELPLINE = {
  number: "100",
  label: "Línea 100",
  detail: "Llamada gratuita, las 24 horas, en castellano, quechua y aimara.",
  url: "https://www.gob.pe/479-linea-100",
} as const;
