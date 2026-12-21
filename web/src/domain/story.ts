import { UNKNOWN } from "../data/constants";
import type { Cube, Manifest, Population } from "../data/schemas";
import { formatInteger, formatMonthRange, formatMonthYear, formatPercent, formatPerThousand, formatPeriod, formatRate } from "../lib/format";
import { commonMonths } from "./calendar";
import { compareYears } from "./compare";
import { aggregateBy, filterRows, sumCases } from "./cube";
import { distribution } from "./distribution";
import { lowMonths, missingMonths, type LowMonth } from "./gaps";
import { severeShare } from "./kpis";
import { completeYears, departmentRates, mapBreaks } from "./map";
import { selectionRate } from "./rates";
import { defaultSelection, selectionDomain, type Selection } from "./selection";
import { monthlySeries } from "./trend";

export type StoryData = {
  manifest: Manifest;
  cubeBase: Cube;
  population: Population;
  ageGroup: Cube;
  aggressorBond: Cube;
  forms: Cube;
};

export type YearMonth = { year: number; month: number };
export type BarDatum = { label: string; value: number; note?: string };

export type TableData = {
  caption: string;
  columns: { key: string; label: string; align?: "left" | "right" }[];
  rows: Record<string, string>[];
};

export type EvolutionChart = {
  kind: "evolution";
  points: (YearMonth & { cases: number | null })[];
  bands: { from: YearMonth; to: YearMonth; label: string }[];
  annotations: { at: YearMonth; label: string; marker: string; align: "left" | "right" }[];
  notes: { marker: string; title: string; note: string }[];
};
export type TypesChart = {
  kind: "types";
  categories: { label: string; values: Record<string, number> }[];
  keys: { key: string; label: string }[];
};
export type PeopleChart = { kind: "people"; age: BarDatum[]; bond: BarDatum[] };
export type PlaceChart = {
  kind: "place";
  year: number;
  values: Record<string, number>;
  breaks: number[];
  selected: string;
  highest: BarDatum[];
  lowest: BarDatum[];
};
export type FormsChart = { kind: "forms"; items: BarDatum[] };

type ChapterBase = {
  number: number;
  topic: string;
  kicker: string;
  headline: string;
  body: string[];
  chartLabel: string;
  table: TableData;
  sources: string;
};
export type Chapter =
  | (ChapterBase & { id: "evolucion"; chart: EvolutionChart })
  | (ChapterBase & { id: "tipos"; chart: TypesChart })
  | (ChapterBase & { id: "quienes"; chart: PeopleChart })
  | (ChapterBase & { id: "donde"; chart: PlaceChart })
  | (ChapterBase & { id: "formas"; chart: FormsChart });

export type LeadPart = string | { emphasis: string };
export type CoverFigure = {
  id: string;
  label: string;
  value: string;
  size?: "display" | "text";
  change?: { value: number; reference: string };
  context?: string;
};
export type Cover = {
  title: string;
  lead: string;
  leadParts: LeadPart[];
  period: string;
  dataDate: string;
  caveat: string;
  figures: CoverFigure[];
};
export type Story = { year: number; cover: Cover; chapters: Chapter[] };

const ALMOST_EQUAL = 0.01;
const STABLE_VARIATION = 0.1;
const LOCKDOWN_DROP = 0.4;
const CAVEAT = "Son casos atendidos, no el total de la violencia que viven las mujeres.";
const RISKS = ["Leve", "Moderado", "Severo"] as const;
const lower = (text: string) => text.toLocaleLowerCase("es-PE");

export function changePhrase(change: number, previous: number): string {
  if (Math.abs(change) < ALMOST_EQUAL) return `casi igual que en ${previous}`;
  return `${formatPercent(Math.abs(change), 1)} ${change > 0 ? "más" : "menos"} que en ${previous}`;
}

// Stable when complete-year totals vary less than 10%; otherwise the headline states the computed trend.
export function evolutionHeadline(totals: { year: number; cases: number }[], dropYear: number | null): string {
  const first = totals[0];
  const last = totals.at(-1);
  if (!first || !last || totals.length < 2) return "Casos atendidos por mes";
  const mean = totals.reduce((s, t) => s + t.cases, 0) / totals.length;
  const sd = Math.sqrt(totals.reduce((s, t) => s + (t.cases - mean) ** 2, 0) / totals.length);
  if (sd / mean < STABLE_VARIATION) {
    return `${dropYear === null ? "Los casos se mantienen estables" : `Tras la caída de ${dropYear}, los casos se mantienen estables`}`;
  }
  const change = last.cases / first.cases - 1;
  return `Los casos atendidos ${change > 0 ? "aumentan" : "disminuyen"}: ${formatPercent(Math.abs(change), 1)} entre ${first.year} y ${last.year}`;
}

const head = (number: number, topic: string) => ({ number, topic, kicker: `Capítulo ${number} · ${topic}` });
const selectionFor = (year: number | null): Selection => ({ year, department: null, violenceType: null, risk: null });
const asBars = (rows: { label: string; share: number; cases: number }[]): BarDatum[] =>
  rows.map((r) => ({ label: r.label, value: r.share, note: `${formatInteger(r.cases)} casos` }));

function runs(months: LowMonth[]): LowMonth[][] {
  const out: LowMonth[][] = [];
  for (const m of months) {
    const run = out.at(-1);
    const prev = run?.at(-1);
    if (run && prev && prev.year === m.year && prev.month + 1 === m.month) run.push(m);
    else out.push([m]);
  }
  return out;
}

function evolution(data: StoryData, latest: number, previous: number | null): Chapter {
  const { manifest, cubeBase } = data;
  const monthsByYear = manifest.months_by_year;
  const series = monthlySeries(cubeBase, selectionFor(null), monthsByYear);
  const points = series.map(({ year, month, cases }) => ({ year, month, cases }));
  const firstYear = points[0]?.year ?? latest;

  const bands = Object.entries(missingMonths(monthsByYear)).flatMap(([year, months]) => {
    const first = months[0];
    const last = months.at(-1);
    if (first === undefined || last === undefined) return [];
    const to = last === 12 ? { year: Number(year) + 1, month: 1 } : { year: Number(year), month: last + 1 };
    return [{ from: { year: Number(year), month: first }, to, label: "Sin registro" }];
  });

  const annotations: EvolutionChart["annotations"] = [];
  const notes: EvolutionChart["notes"] = [];
  const letter = () => String.fromCharCode(65 + annotations.length);

  const drop = points.find((p, i) => {
    const before = points[i - 1];
    return p.year === firstYear && before?.cases != null && p.cases !== null && p.cases < before.cases * (1 - LOCKDOWN_DROP);
  });
  const dropBefore = drop ? points[points.indexOf(drop) - 1] : undefined;
  if (drop && dropBefore?.cases) {
    const fall = 1 - (drop.cases ?? 0) / dropBefore.cases;
    const marker = letter();
    const covid = drop.year === 2020 && drop.month === 3 ? "; coincide con el inicio de la cuarentena por la COVID-19" : "";
    annotations.push({ at: { year: drop.year, month: drop.month }, label: `${formatMonthYear(drop.year, drop.month)}: caída fuerte`, marker, align: "right" });
    notes.push({
      marker,
      title: formatMonthYear(drop.year, drop.month),
      note: `Los casos bajan ${formatPercent(fall)} frente a ${formatMonthYear(dropBefore.year, dropBefore.month)}${covid}.`,
    });
  }

  const lowRuns = runs(lowMonths(series));
  for (const run of lowRuns) {
    const first = run[0];
    const last = run.at(-1);
    const middle = run[Math.floor(run.length / 2)];
    if (!first || !last || !middle) continue;
    const ratios = run.map((m) => m.cases / m.reference);
    const marker = letter();
    const range = `${formatMonthRange(run.map((m) => m.month))} ${first.year}`;
    annotations.push({ at: { year: middle.year, month: middle.month }, label: `${range}: registro muy bajo`, marker, align: "right" });
    notes.push({
      marker,
      title: range,
      note: `Entre ${formatPercent(Math.min(...ratios))} y ${formatPercent(Math.max(...ratios))} de los casos habituales en esos meses. Un registro bajo no significa menos violencia.`,
    });
  }

  const latestTotal = sumCases(filterRows(cubeBase, { year: latest }));
  const marker = letter();
  annotations.push({ at: { year: latest, month: 1 }, label: `${latest}: último año completo`, marker, align: "left" });
  const vsPrevious = previous === null ? "" : `, ${changePhrase(compareYears(cubeBase, selectionFor(null), previous, latest, monthsByYear).change ?? 0, previous)}`;
  notes.push({ marker, title: String(latest), note: `${formatInteger(latestTotal)} casos atendidos${vsPrevious}.` });

  const totals = completeYears(monthsByYear).map((year) => ({ year, cases: sumCases(filterRows(cubeBase, { year })) }));
  const dropYear = lowRuns[0]?.[0]?.year ?? drop?.year ?? null;
  const min = Math.min(...totals.map((t) => t.cases));
  const max = Math.max(...totals.map((t) => t.cases));
  const body = [`En los años completos (${totals[0]?.year}–${latest}) se atendieron entre ${formatInteger(min)} y ${formatInteger(max)} casos cada año.`];
  const gaps = Object.entries(missingMonths(monthsByYear)).filter(([, months]) => months.length > 0);
  const gapText = gaps.map(([year, months]) => `En ${year} no hay registros de ${formatMonthRange(months)}`).join(". ");
  const lowRange = lowRuns[0];
  const lowText = lowRange?.[0]
    ? `Los meses de ${formatMonthRange(lowRange.map((m) => m.month))} de ${lowRange[0].year} tuvieron muchos menos casos que lo habitual`
    : "";
  const second = [gapText, lowText].filter(Boolean).join(". ");
  if (second) body.push(`${second}.`);

  return {
    id: "evolucion",
    ...head(1, "Evolución"),
    headline: evolutionHeadline(totals, dropYear),
    body,
    chartLabel: `Casos atendidos por mes, ${firstYear} a ${latest}`,
    chart: { kind: "evolution", points, bands, annotations, notes },
    table: {
      caption: "Casos atendidos por mes",
      columns: [
        { key: "month", label: "Mes" },
        { key: "cases", label: "Casos", align: "right" },
      ],
      rows: points.map((p) => ({ month: formatMonthYear(p.year, p.month), cases: p.cases === null ? "Sin datos" : formatInteger(p.cases) })),
    },
    sources: `Fuente: registros de los Centros Emergencia Mujer, ${formatPeriod(monthsByYear)}.`,
  };
}

function types(data: StoryData, latest: number): Chapter {
  const { cubeBase } = data;
  const rows = filterRows(cubeBase, { year: latest });
  const total = sumCases(rows);
  const stats = aggregateBy(cubeBase, rows, "violence_type")
    .filter((t) => t.cases > 0)
    .map((t) => {
      const typeRows = filterRows(cubeBase, { year: latest, violence_type: t.value });
      const byRisk = Object.fromEntries(aggregateBy(cubeBase, typeRows, "risk_level").map((r) => [String(r.value), r.cases]));
      return { label: String(t.value), cases: t.cases, share: t.cases / total, severe: (byRisk.Severo ?? 0) / t.cases, byRisk };
    })
    .sort((a, b) => b.cases - a.cases);
  const top = stats[0];
  if (!top) throw new Error(`No cases in ${latest}`);
  const topSevere = stats.reduce((a, b) => (b.severe > a.severe ? b : a), top);
  const headline =
    top.label === topSevere.label
      ? `La violencia ${lower(top.label)} es la más frecuente (${formatPercent(top.share)}) y la que más casos con riesgo severo reúne (${formatPercent(top.severe)})`
      : `La violencia ${lower(top.label)} es la más frecuente (${formatPercent(top.share)}); la ${lower(topSevere.label)} tiene la mayor proporción de riesgo severo (${formatPercent(topSevere.severe)})`;
  return {
    id: "tipos",
    ...head(2, "Tipo de violencia y riesgo"),
    headline,
    body: [
      `Cada barra muestra cómo se reparte el riesgo evaluado dentro de un tipo de violencia, en ${latest}.`,
      "El nivel de riesgo lo evalúa el CEM al atender cada caso.",
    ],
    chartLabel: `Casos de ${latest} según tipo de violencia y nivel de riesgo`,
    chart: {
      kind: "types",
      categories: stats.map((s) => ({ label: s.label, values: Object.fromEntries(RISKS.map((r) => [r, s.byRisk[r] ?? 0])) })),
      keys: RISKS.map((r) => ({ key: r, label: r })),
    },
    table: {
      caption: `Casos de ${latest} según tipo de violencia`,
      columns: [
        { key: "type", label: "Tipo de violencia" },
        { key: "cases", label: "Casos", align: "right" },
        { key: "share", label: "Del total", align: "right" },
        { key: "severe", label: "Con riesgo severo", align: "right" },
      ],
      rows: stats.map((s) => ({ type: s.label, cases: formatInteger(s.cases), share: formatPercent(s.share, 1), severe: formatPercent(s.severe, 1) })),
    },
    sources: `Fuente: registros de los Centros Emergencia Mujer, ${latest}.`,
  };
}

const bondClause = (label: string) => {
  const text = lower(label).replace("vínculo relacional", "vínculo");
  return text.startsWith("sin ") ? `no tenía ${text.slice(4)}` : `tenía un ${text}`;
};

function people(data: StoryData, latest: number): Chapter {
  const sel = selectionFor(latest);
  const total = sumCases(filterRows(data.cubeBase, { year: latest }));
  const age = distribution(data.ageGroup, sel, "age_group", total);
  const bond = distribution(data.aggressorBond, sel, "aggressor_bond", total);
  const topAge = age[0];
  const topBond = bond[0];
  if (!topAge || !topBond) throw new Error(`No breakdown for ${latest}`);
  const headline = `El agresor ${bondClause(topBond.label)} en el ${formatPercent(topBond.share)} de los casos, y el ${formatPercent(topAge.share)} de las mujeres atendidas tenía de ${topAge.label}`;
  return {
    id: "quienes",
    ...head(3, "Quiénes"),
    headline,
    body: [
      `Edad de las personas atendidas y vínculo con el agresor, en ${latest}.`,
      "Cada porcentaje es la parte del total de casos de ese año.",
    ],
    chartLabel: `Casos de ${latest} según edad y vínculo con el agresor`,
    chart: { kind: "people", age: asBars(age), bond: asBars(bond) },
    table: {
      caption: `Casos de ${latest} según edad y vínculo con el agresor`,
      columns: [
        { key: "group", label: "Dato" },
        { key: "label", label: "Categoría" },
        { key: "cases", label: "Casos", align: "right" },
        { key: "share", label: "Del total", align: "right" },
      ],
      rows: [
        ...age.map((r) => ({ group: "Edad", label: r.label, cases: formatInteger(r.cases), share: formatPercent(r.share, 1) })),
        ...bond.map((r) => ({ group: "Vínculo con el agresor", label: r.label, cases: formatInteger(r.cases), share: formatPercent(r.share, 1) })),
      ],
    },
    sources: `Fuente: registros de los Centros Emergencia Mujer, ${latest}.`,
  };
}

function place(data: StoryData, latest: number): Chapter {
  const { cubeBase, population, manifest } = data;
  const sel = selectionFor(latest);
  const rows = departmentRates(cubeBase, population, sel, latest).sort((a, b) => b.rate - a.rate);
  const national = selectionRate(cubeBase, population, sel);
  const top = rows[0];
  if (!top || !national) throw new Error(`No department rates for ${latest}`);
  const ratio = top.rate / national.rate;
  const topCases = rows.reduce((a, b) => (b.cases > a.cases ? b : a), top);
  const bar = (r: (typeof rows)[number]): BarDatum => ({ label: r.department, value: r.rate, note: `${formatInteger(r.cases)} casos` });
  const body = [
    `${top.department} registró ${formatRate(top.rate)} casos por cada 100,000 mujeres; el promedio nacional fue ${formatRate(national.rate)}.`,
  ];
  if (topCases.department !== top.department) {
    body.push(`${topCases.department} atendió más casos (${formatInteger(topCases.cases)}), pero la tasa compara los casos con el número de mujeres de cada departamento.`);
  }
  const years = completeYears(manifest.months_by_year);
  const breaks = mapBreaks(cubeBase, population, defaultSelection(selectionDomain(cubeBase)), years);
  return {
    id: "donde",
    ...head(4, "Dónde"),
    headline: `${top.department} tiene la tasa más alta: ${formatRate(ratio)} veces la tasa nacional`,
    body,
    chartLabel: `Mapa del Perú: casos por 100,000 mujeres según departamento, ${latest}`,
    chart: {
      kind: "place",
      year: latest,
      values: Object.fromEntries(rows.map((r) => [r.department, r.rate])),
      breaks,
      selected: top.department,
      highest: rows.slice(0, 3).map(bar),
      lowest: rows.slice(-3).reverse().map(bar),
    },
    table: {
      caption: `Casos por 100,000 mujeres según departamento, ${latest}`,
      columns: [
        { key: "department", label: "Departamento" },
        { key: "rate", label: "Casos por 100,000 mujeres", align: "right" },
        { key: "cases", label: "Casos", align: "right" },
      ],
      rows: rows.map((r) => ({ department: r.department, rate: formatRate(r.rate), cases: formatInteger(r.cases) })),
    },
    sources: `Fuente: registros de los Centros Emergencia Mujer, ${latest}; INEI, población femenina estimada.`,
  };
}

function forms(data: StoryData, latest: number): Chapter {
  const total = sumCases(filterRows(data.cubeBase, { year: latest }));
  const all = distribution(data.forms, selectionFor(latest), "aggression_form", total).filter((r) => r.label !== UNKNOWN);
  const topFive = all.slice(0, 5);
  const top = topFive[0];
  if (!top) throw new Error(`No aggression forms for ${latest}`);
  const detail = lower(top.label.split(" - ").at(-1) ?? top.label);
  const overlap = topFive.reduce((s, r) => s + r.share, 0) > 1;
  return {
    id: "formas",
    ...head(5, "Formas de agresión"),
    headline: `La forma de agresión más frecuente es «${detail}»: aparece en el ${formatPercent(top.share)} de los casos`,
    body: [
      `Estas son las cinco formas más frecuentes en ${latest}, como parte del total de casos.`,
      overlap
        ? "Un mismo caso puede tener más de una forma de agresión, por eso los porcentajes suman más de 100%."
        : "Un mismo caso puede tener más de una forma de agresión.",
    ],
    chartLabel: `Cinco formas de agresión más frecuentes, ${latest}`,
    chart: { kind: "forms", items: asBars(topFive) },
    table: {
      caption: `Formas de agresión más frecuentes, ${latest}`,
      columns: [
        { key: "form", label: "Forma de agresión" },
        { key: "cases", label: "Casos con esta forma", align: "right" },
        { key: "share", label: "De todos los casos", align: "right" },
      ],
      rows: all.slice(0, 10).map((r) => ({ form: r.label, cases: formatInteger(r.cases), share: formatPercent(r.share, 1) })),
    },
    sources: `Fuente: registros de los Centros Emergencia Mujer, ${latest}.`,
  };
}

function cover(data: StoryData, latest: number, previous: number | null): Cover {
  const { manifest, cubeBase, population } = data;
  const monthsByYear = manifest.months_by_year;
  const sel = selectionFor(latest);
  const cases = sumCases(filterRows(cubeBase, { year: latest }));
  const rows = departmentRates(cubeBase, population, sel, latest);
  const top = rows.reduce((a, b) => (b.rate > a.rate ? b : a));
  const national = selectionRate(cubeBase, population, sel);
  const comparison = previous === null ? null : compareYears(cubeBase, selectionFor(null), previous, latest, monthsByYear);
  const severe = severeShare(cubeBase, sel);

  const leadParts: LeadPart[] = [
    `En ${latest} los CEM atendieron `,
    { emphasis: formatInteger(cases) },
    " casos de violencia contra las mujeres",
    comparison?.change != null && previous !== null ? `, ${changePhrase(comparison.change, previous)}` : "",
    `; ${top.department} registró la tasa más alta: `,
    { emphasis: formatRate(top.rate) },
    " por cada 100,000 mujeres.",
  ];
  const lastYear = Math.max(...Object.keys(monthsByYear).map(Number));
  const lastMonth = Math.max(...(monthsByYear[String(lastYear)] ?? [12]));
  const figures: CoverFigure[] = [
    {
      id: "casos",
      label: "Casos atendidos",
      value: formatInteger(cases),
      ...(comparison?.change != null && previous !== null
        ? { change: { value: comparison.change, reference: `${previous} (${formatMonthRange(commonMonths(monthsByYear, [previous, latest]))})` } }
        : {}),
      context: `En ${latest}`,
    },
    ...(national ? [{ id: "tasa", label: "Casos por 100,000 mujeres", value: formatRate(national.rate), context: `Tasa nacional ${latest}: ${formatPerThousand(national.rate)}` }] : []),
    ...(severe === null ? [] : [{ id: "severo", label: "Con riesgo severo", value: formatPercent(severe), context: "De los casos atendidos" }]),
    { id: "departamento", label: "Tasa más alta", value: top.department, size: "text" as const, context: `${formatRate(top.rate)} por 100,000 mujeres` },
  ];
  return {
    title: "Casos de violencia contra las mujeres atendidos en los CEM del Perú",
    lead: leadParts.map((p) => (typeof p === "string" ? p : p.emphasis)).join(""),
    leadParts,
    period: formatPeriod(monthsByYear),
    dataDate: `Datos hasta ${formatMonthYear(lastYear, lastMonth)}`,
    caveat: CAVEAT,
    figures,
  };
}

// The story is the national picture of the latest complete year; nothing in it is typed by hand.
export function buildStory(data: StoryData): Story {
  const years = completeYears(data.manifest.months_by_year);
  const latest = years.at(-1);
  if (latest === undefined) throw new Error("No complete year to tell the story with");
  const previous = years.length > 1 ? (years.at(-2) ?? null) : null;
  return {
    year: latest,
    cover: cover(data, latest, previous),
    chapters: [evolution(data, latest, previous), types(data, latest), people(data, latest), place(data, latest), forms(data, latest)],
  };
}
