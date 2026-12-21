import { UNKNOWN } from "@/data/constants";
import type { Cube, DepartmentRates, Manifest, MethodologyCleaning, MethodologyModels, MethodologyQuality } from "@/data/schemas";
import { formatInteger, formatMonthRange, formatPercent } from "@/lib/format";
import { departmentGaps, lowestMonths, monthCoverage, monthlyComparison } from "./datos";
import { sentinelSpan } from "./preparacion";

// Same order as `limitations` in methodology_models.json; the length check below keeps them in step.
const MODEL_LIMITATIONS_ES = [
  "La variable que se predice es la valoración de riesgo que hace el personal del CEM: el modelo reproduce esa valoración, no predice daños futuros.",
  "No sirve para decidir casos individuales: los efectos son pequeños, los datos son un registro administrativo y el análisis solo respalda descripciones de grupos.",
  "Las reiteraciones de atención (reingreso, reincidente, continuador) rompen la independencia: sin identificador de persona, una misma mujer puede caer en varias particiones y las métricas de validación cruzada resultan optimistas.",
  "Cambio de distribución por año: la prueba usa el año más reciente (fuera de tiempo), así que la diferencia entre validación y prueba mezcla sobreajuste con cambios reales del registro.",
  "Los hiperparámetros se eligieron con las mismas particiones que usa la prueba de Nadeau–Bengio, lo que favorece a las rejillas más flexibles; el año de prueba nunca se usó para elegir nada.",
  "El balanceo de clases (todos los modelos salvo KNN) aleja las probabilidades de las proporciones reales, por lo que la calibración es descriptiva y no estima frecuencias base.",
  "La importancia por permutación reparte el crédito entre variables muy asociadas (por ejemplo denuncia previa y medida de protección), de modo que cada una parece menos importante que el par.",
  "Son datos observacionales de un registro: solo permiten hablar de asociaciones, no de causas.",
];

export function modelLimitations(models: MethodologyModels): string[] {
  if (models.limitations.length !== MODEL_LIMITATIONS_ES.length) {
    throw new Error("The models report changed its limitations list: update the Spanish limitation texts");
  }
  return MODEL_LIMITATIONS_ES;
}

type Inputs = {
  quality: MethodologyQuality;
  cleaning: MethodologyCleaning;
  models: MethodologyModels;
  manifest: Manifest;
  cube: Cube;
  rates: DepartmentRates;
};

export function dataLimitations({ quality, models, manifest, cube, rates }: Inputs): { title: string; text: string }[] {
  const attention = quality.categories.attention_status ?? [];
  const repeats = attention
    .filter((c) => ["Reingreso", "Reincidente", "Continuador"].includes(c.value ?? ""))
    .reduce((n, c) => n + c.count, 0);
  const incomplete = monthCoverage(manifest).filter((c) => c.missing.length > 0);
  const complete = monthCoverage(manifest).filter((c) => c.missing.length === 0).map((c) => c.year);
  const comparison = monthlyComparison(cube, manifest, 2020, 2021);
  const low = lowestMonths(comparison, 3);
  const lowShares = comparison.filter((r) => low.includes(r.month)).map((r) => r.share);
  const worst = departmentGaps(cube, 2020, 2021, low, 1)[0];
  const modality = sentinelSpan(quality, "violence_modality", "No recogida en esta versión");
  const disability = sentinelSpan(quality, "disability", UNKNOWN);
  const femicideUnknown = quality.categories.femicide_attempt?.find((c) => c.value === UNKNOWN)?.count ?? 0;
  const { age_zero: ageZero, age_100_plus: age100 } = quality.consistency;

  return [
    {
      title: "Son registros de atención, no prevalencia",
      text: "Cada fila es una atención de un CEM. No mide cuántas mujeres viven violencia: muchas no denuncian ni llegan a un servicio, y el acceso a los CEM varía entre departamentos.",
    },
    {
      title: "Mujeres repetidas",
      text: `No hay identificador de persona. ${formatInteger(quality.duplicates.rows)} filas son copias exactas de otra (en ${formatInteger(quality.duplicates.groups)} grupos) y se conservaron porque pueden ser mujeres distintas con los mismos datos. Además, ${formatInteger(repeats)} atenciones (${formatPercent(repeats / quality.rows, 1)}) son reingresos, reincidencias o continuadoras, es decir, mujeres que ya habían sido atendidas.`,
    },
    {
      title: "Cambios en la ficha",
      text: `La ficha cambió a lo largo del período. La discapacidad no se recogía en ${formatInteger(disability?.cases ?? 0)} casos de ${disability?.firstYear}–${disability?.lastYear}, y la modalidad de violencia no se recogía en ${formatInteger(modality?.cases ?? 0)} casos de ${modality?.firstYear}–${modality?.lastYear}. Estos casos se marcan como «No recogida en esta versión» y no se imputan ni se comparan entre períodos.`,
    },
    {
      title: "2020 es un año incompleto y atípico",
      text: `${incomplete.map((c) => `${c.year} no tiene registros de ${formatMonthRange(c.missing)}`).join("; ")}. Además, los meses con datos de ${formatMonthRange(low)} de 2020 registran entre ${formatPercent(Math.min(...lowShares))} y ${formatPercent(Math.max(...lowShares))} de los casos de los mismos meses de 2021${worst ? `; en ${worst.department} solo ${formatInteger(worst.cases)} frente a ${formatInteger(worst.baseCases)}` : ""}. Por eso las comparaciones entre años usan solo los meses presentes en todos ellos y el modelo de conteos anuales usa ${Math.min(...complete)}–${Math.max(...complete)}.`,
    },
    {
      title: "Valores desconocidos y atípicos",
      text: `Hay ${formatInteger(rates.excluded_unknown_department_cases)} casos sin departamento (fuera de las tasas), ${formatInteger(femicideUnknown)} sin dato sobre tentativa de feminicidio, ${formatInteger(ageZero)} con edad 0 y ${formatInteger(age100)} con 100 años o más. Se conservaron y señalaron; en el modelo, ${formatPercent(models.missing_data.share_rows_with_any_sentinel, 3)} de las filas tiene algún valor desconocido.`,
    },
    {
      title: "Tasas por departamento",
      text: "Las tasas por 100 mil mujeres usan estimaciones de población del INEI, no censos de cada año, y los límites del mapa están generalizados. Una tasa alta indica más atenciones por habitante, no necesariamente más violencia.",
    },
    {
      title: "La base solo contiene mujeres",
      text: "El sexo es constante, por lo que no puede ser la variable respuesta: se analiza el nivel de riesgo valorado por el CEM.",
    },
  ];
}
