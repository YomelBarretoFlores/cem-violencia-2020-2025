import { beforeAll, describe, expect, it } from "vitest";
import { loadBreakdownCube, loadCubeBase, loadDepartmentRates, loadFormsCube, loadManifest, loadPopulation } from "@/data/artifacts";
import type { Cube } from "@/data/schemas";
import { formatInteger, formatPercent, formatRate } from "@/lib/format";
import { buildStory, changePhrase, evolutionHeadline, type Story, type StoryData } from "./story";

// Independent of the domain helpers on purpose: plain loops over the raw rows.
function rawSum(cube: Cube, filter: Record<string, string | number>, by?: string) {
  const at = (d: string) => cube.dimensions.indexOf(d);
  const totals = new Map<string, number>();
  for (const row of cube.rows) {
    const ok = Object.entries(filter).every(([d, v]) => cube.values[d]?.[row[at(d)] ?? -1] === v);
    if (!ok) continue;
    const key = by ? String(cube.values[by]?.[row[at(by)] ?? -1]) : "all";
    totals.set(key, (totals.get(key) ?? 0) + (row.at(-1) ?? 0));
  }
  return totals;
}

let story: Story;
let data: StoryData;
const base = loadCubeBase();
const total2025 = rawSum(base, { year: 2025 }).get("all") ?? 0;
const total2024 = rawSum(base, { year: 2024 }).get("all") ?? 0;

beforeAll(async () => {
  data = {
    manifest: loadManifest(),
    cubeBase: base,
    population: loadPopulation(),
    ageGroup: await loadBreakdownCube("age_group"),
    aggressorBond: await loadBreakdownCube("aggressor_bond"),
    forms: await loadFormsCube(),
  };
  story = buildStory(data);
});

describe("changePhrase", () => {
  it("says 'casi igual' below 1% in either direction", () => {
    expect(changePhrase(0.004, 2024)).toBe("casi igual que en 2024");
    expect(changePhrase(-0.0099, 2024)).toBe("casi igual que en 2024");
  });
  it("states the size and direction otherwise", () => {
    expect(changePhrase(0.052, 2024)).toBe("5.2% más que en 2024");
    expect(changePhrase(-0.1, 2024)).toBe("10.0% menos que en 2024");
  });
});

describe("evolutionHeadline", () => {
  const years = (cases: number[]) => cases.map((c, i) => ({ year: 2021 + i, cases: c }));
  it("is 'estables' when the coefficient of variation is under 10%", () => {
    expect(evolutionHeadline(years([100, 105, 95, 100]), 2020)).toBe("Tras la caída de 2020, los casos se mantienen estables");
  });
  it("phrases a rise or a fall with its size otherwise", () => {
    expect(evolutionHeadline(years([100, 150, 200]), null)).toBe("Los casos atendidos aumentan: 100.0% entre 2021 y 2023");
    expect(evolutionHeadline(years([200, 150, 100]), null)).toBe("Los casos atendidos disminuyen: 50.0% entre 2021 y 2023");
  });
});

describe("cover", () => {
  it("states the latest complete year total, the change and the top department rate", () => {
    const rows = loadDepartmentRates().rows.filter((r) => r.year === 2025);
    const top = rows.reduce((a, b) => (b.rate > a.rate ? b : a));
    expect(story.cover.lead).toBe(
      `En 2025 los CEM atendieron ${formatInteger(total2025)} casos de violencia contra las mujeres, ` +
        `${changePhrase(total2025 / total2024 - 1, 2024)}; ${top.department} registró la tasa más alta: ` +
        `${formatRate(top.rate)} por cada 100,000 mujeres.`,
    );
    expect(story.cover.lead).toContain("141,808");
    expect(story.cover.lead).toContain("casi igual que en 2024");
  });
  it("has the title, period, data date and the caveat", () => {
    expect(story.cover.title.length).toBeGreaterThan(10);
    expect(story.cover.period).toBe("ene 2020 – dic 2025");
    expect(story.cover.dataDate).toBe("Datos hasta dic 2025");
    expect(story.cover.caveat).toBe("Son casos atendidos, no el total de la violencia que viven las mujeres.");
  });
  it("lists four figures with the total and its comparison period", () => {
    expect(story.cover.figures).toHaveLength(4);
    const [cases] = story.cover.figures;
    expect(cases?.value).toBe(formatInteger(total2025));
    expect(cases?.change?.reference).toBe("2024 (ene–dic)");
    expect(cases?.change?.value).toBeCloseTo(total2025 / total2024 - 1, 12);
  });
  it("leads with emphasised numbers that rebuild the lead", () => {
    const rebuilt = story.cover.leadParts.map((p) => (typeof p === "string" ? p : p.emphasis)).join("");
    expect(rebuilt).toBe(story.cover.lead);
    expect(story.cover.leadParts.some((p) => typeof p !== "string" && p.emphasis === "141,808")).toBe(true);
  });
});

describe("chapters", () => {
  it("are five, numbered, in order, each with a finding, body, table and source", () => {
    expect(story.chapters.map((c) => c.id)).toEqual(["evolucion", "tipos", "quienes", "donde", "formas"]);
    story.chapters.forEach((c, i) => {
      expect(c.number).toBe(i + 1);
      expect(c.kicker.startsWith(`Capítulo ${i + 1} · `)).toBe(true);
      expect(c.headline.length).toBeGreaterThan(20);
      expect(c.body.length).toBeGreaterThanOrEqual(1);
      expect(c.table.rows.length).toBeGreaterThan(0);
      expect(c.sources).toMatch(/^Fuente/);
      expect(`${c.headline} ${c.body.join(" ")}`).not.toMatch(/undefined|NaN|null/);
    });
  });
});

describe("chapter 1: evolution", () => {
  it("has the 72 monthly points, the missing band and lettered annotations A, B, C", () => {
    const chapter = story.chapters[0];
    if (chapter?.id !== "evolucion") throw new Error("expected evolucion");
    expect(chapter.chart.points).toHaveLength(72);
    expect(chapter.chart.points.filter((p) => p.cases === null).map((p) => `${p.year}-${p.month}`)).toEqual(["2020-4", "2020-5", "2020-6"]);
    expect(chapter.chart.bands).toEqual([{ from: { year: 2020, month: 4 }, to: { year: 2020, month: 7 }, label: "Sin registro" }]);
    expect(chapter.chart.annotations.map((a) => a.marker)).toEqual(["A", "B", "C"]);
    expect(chapter.chart.notes.map((n) => n.marker)).toEqual(["A", "B", "C"]);
  });
  it("places A where 2020 first falls by more than 40% (computed), B in the low months, C in the latest year", () => {
    const chapter = story.chapters[0];
    if (chapter?.id !== "evolucion") throw new Error("expected evolucion");
    const month = (m: number) => rawSum(base, { year: 2020, month: m }).get("all") ?? 0;
    expect(month(3) / month(2) - 1).toBeLessThan(-0.4);
    const [a, b, c] = chapter.chart.annotations;
    expect(a?.at).toEqual({ year: 2020, month: 3 });
    expect(b?.at.year).toBe(2020);
    expect([7, 8, 9]).toContain(b?.at.month);
    expect(c?.at).toEqual({ year: 2025, month: 1 });
  });
  it("calls the series stable because the complete-year totals vary less than 10%", () => {
    const totals = [2021, 2022, 2023, 2024, 2025].map((y) => rawSum(base, { year: y }).get("all") ?? 0);
    const mean = totals.reduce((s, v) => s + v, 0) / totals.length;
    const sd = Math.sqrt(totals.reduce((s, v) => s + (v - mean) ** 2, 0) / totals.length);
    expect(sd / mean).toBeLessThan(0.1);
    expect(story.chapters[0]?.headline).toBe("Tras la caída de 2020, los casos se mantienen estables");
    expect(story.chapters[0]?.body.join(" ")).toContain(formatInteger(Math.min(...totals)));
    expect(story.chapters[0]?.body.join(" ")).toContain(formatInteger(Math.max(...totals)));
  });
});

describe("chapter 2: types and risk", () => {
  it("names the most frequent type and the one with the highest severe share", () => {
    const byType = rawSum(base, { year: 2025 }, "violence_type");
    const severe = rawSum(base, { year: 2025, risk_level: "Severo" }, "violence_type");
    const [topType] = [...byType].sort((a, b) => b[1] - a[1]);
    const [topSevere] = [...severe.keys()].sort((a, b) => (severe.get(b) ?? 0) / (byType.get(b) ?? 1) - (severe.get(a) ?? 0) / (byType.get(a) ?? 1));
    const headline = story.chapters[1]?.headline ?? "";
    expect(headline).toContain(`violencia ${topType?.[0].toLocaleLowerCase("es-PE")}`);
    expect(headline).toContain(`${topSevere?.toLocaleLowerCase("es-PE")}`);
    expect(headline).toContain(formatPercent((topType?.[1] ?? 0) / total2025));
    const chart = story.chapters[1]?.chart;
    if (chart?.kind !== "types") throw new Error("expected types chart");
    const sum = chart.categories.reduce((s, c) => s + Object.values(c.values).reduce((a, b) => a + b, 0), 0);
    expect(sum).toBe(total2025);
  });
});

describe("chapter 3: who", () => {
  it("builds the headline from the top bond and the top age group shares", () => {
    const bond = rawSum(data.aggressorBond, { year: 2025 }, "aggressor_bond");
    const age = rawSum(data.ageGroup, { year: 2025 }, "age_group");
    const topBond = Math.max(...bond.values());
    const topAge = Math.max(...age.values());
    const headline = story.chapters[2]?.headline ?? "";
    expect(headline).toContain(formatPercent(topBond / total2025));
    expect(headline).toContain(formatPercent(topAge / total2025));
    expect(headline).toContain("vínculo de pareja");
    expect(headline).toContain("18 a 59 años");
  });
});

describe("chapter 4: where", () => {
  it("names the top department, its rate and how many times the national rate", () => {
    const rows = loadDepartmentRates().rows.filter((r) => r.year === 2025);
    const top = rows.reduce((a, b) => (b.rate > a.rate ? b : a));
    const headline = story.chapters[3]?.headline ?? "";
    expect(headline).toContain(top.department);
    expect(headline).toContain(formatRate(top.ratio_to_national));
    expect(`${headline} ${story.chapters[3]?.body.join(" ")}`).toContain(formatRate(top.rate));
    const chart = story.chapters[3]?.chart;
    if (chart?.kind !== "place") throw new Error("expected place chart");
    expect(chart.highest.map((d) => d.label)[0]).toBe(top.department);
    expect(chart.highest).toHaveLength(3);
    expect(chart.lowest).toHaveLength(3);
    expect(chart.breaks).toHaveLength(6);
    expect(chart.selected).toBe(top.department);
  });
});

describe("chapter 5: forms", () => {
  it("lists the five most frequent forms as a share of all cases and warns they overlap", () => {
    const forms = rawSum(data.forms, { year: 2025 }, "aggression_form");
    const sorted = [...forms].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const chart = story.chapters[4]?.chart;
    if (chart?.kind !== "forms") throw new Error("expected forms chart");
    expect(chart.items.map((i) => i.label)).toEqual(sorted.map(([label]) => label));
    expect(chart.items[0]?.value).toBeCloseTo((sorted[0]?.[1] ?? 0) / total2025, 12);
    expect(story.chapters[4]?.headline).toContain(formatPercent((sorted[0]?.[1] ?? 0) / total2025));
    expect(story.chapters[4]?.headline).toContain("gritos e insultos");
    expect(story.chapters[4]?.body.join(" ")).toContain("más de una forma");
  });
});

describe("chapter 3 wording", () => {
  it("attributes the age group to the women attended, not to the aggressor", () => {
    const people = story.chapters.find((c) => c.id === "quienes");
    expect(people?.headline).toMatch(/de las mujeres atendidas tenía/);
    expect(people?.headline).not.toMatch(/personas de/);
  });
});
