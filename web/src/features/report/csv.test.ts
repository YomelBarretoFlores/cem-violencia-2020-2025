import { describe, expect, it } from "vitest";
import { loadCubeBase, loadManifest, loadPopulation } from "@/data/artifacts";
import type { Cube } from "@/data/schemas";
import type { Selection } from "@/domain";
import { buildDashboardView } from "../dashboard/viewModel";
import { csvField, selectionCsv } from "./csv";

const cubeBase = loadCubeBase();
const data = { cubeBase, population: loadPopulation(), manifest: loadManifest() };
const all: Selection = { year: null, department: null, violenceType: null, risk: null };

const parse = (csv: string) =>
  csv
    .replace(/^\uFEFF/, "")
    .split("\r\n")
    .map((line) => line.split(","));
const casesSum = (csv: string) => parse(csv).slice(1).reduce((s, r) => s + Number(r.at(-1)), 0);

describe("selectionCsv", () => {
  it("starts with a UTF-8 BOM and the Spanish header, with CRLF line endings", () => {
    const csv = selectionCsv(cubeBase, all);
    expect(csv.startsWith("\uFEFFAño,Mes,Departamento,Tipo de violencia,Nivel de riesgo,Casos\r\n")).toBe(true);
    expect(csv.replace(/\r\n/g, "").includes("\n")).toBe(false);
  });

  it.each<[string, Selection]>([
    ["default 2025", { ...all, year: 2025 }],
    ["Cusco 2025", { ...all, year: 2025, department: "Cusco" }],
    ["all years", all],
    ["type and risk", { ...all, year: 2024, violenceType: "Física", risk: "Severo" }],
  ])("sums the Casos column to the dashboard figure: %s", (_name, selection) => {
    expect(casesSum(selectionCsv(cubeBase, selection))).toBe(buildDashboardView(data, selection).cases);
  });

  it("matches the known totals", () => {
    expect(casesSum(selectionCsv(cubeBase, { ...all, year: 2025 }))).toBe(141808);
    expect(casesSum(selectionCsv(cubeBase, { ...all, year: 2025, department: "Cusco" }))).toBe(9190);
    expect(casesSum(selectionCsv(cubeBase, all))).toBe(798329);
  });

  it("decodes labels, writes plain numbers and sorts by year, month, department", () => {
    const rows = parse(selectionCsv(cubeBase, all)).slice(1);
    const keys = rows.map(([y, m, d]) => [Number(y), Number(m), d] as const);
    const sorted = [...keys].sort((a, b) => a[0] - b[0] || a[1] - b[1] || String(a[2]).localeCompare(String(b[2]), "es"));
    expect(keys).toEqual(sorted);
    expect(rows.every((r) => r.length === 6 && /^\d+$/.test(r[5] ?? ""))).toBe(true);
    expect(rows[0]?.[0]).toBe("2020");
  });

  it("quotes values holding commas, quotes or line breaks", () => {
    const cube: Cube = {
      dimensions: ["year", "month", "department", "violence_type", "risk_level"],
      values: {
        year: [2025],
        month: [1],
        department: ['Lima, "Centro"'],
        violence_type: ["Económica o patrimonial"],
        risk_level: ["Leve"],
      },
      rows: [[0, 0, 0, 0, 0, 1234]],
    };
    const lines = selectionCsv(cube, all).replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[1]).toBe('2025,1,"Lima, ""Centro""",Económica o patrimonial,Leve,1234');
  });
});

describe("csvField", () => {
  it("leaves plain text alone and quotes the rest", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField("a,b")).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField("two\nlines")).toBe('"two\nlines"');
  });
});
