export const METHODOLOGY_PAGES = [
  { slug: "datos", label: "Datos y calidad", title: "Carga y revisión de los datos" },
  { slug: "preparacion", label: "Preparación de la base", title: "Cómo preparamos la base" },
  { slug: "estadistica", label: "Pruebas estadísticas", title: "Pruebas estadísticas y sus supuestos" },
  { slug: "modelos", label: "Modelos: KNN y los demás", title: "Comparación de KNN con los demás modelos" },
  { slug: "limitaciones", label: "Limitaciones", title: "Limitaciones" },
] as const;
export type MethodologySlug = (typeof METHODOLOGY_PAGES)[number]["slug"];
