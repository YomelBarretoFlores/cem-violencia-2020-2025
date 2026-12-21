import type { jsPDF } from "jspdf";
import { MAP_SEQUENTIAL } from "@/styles/palette";
import { formatInteger, formatPercent } from "@/lib/format";
import type { ReportModel } from "./reportModel";

export interface ReportSvgs {
  trend?: SVGSVGElement | null;
  map?: SVGSVGElement | null;
}

const INK = "#1f1c18";
const MUTED = "#5c554d";
const LINE = "#e4dfd6";
const PAGE = { w: 210, h: 297, margin: 16 };
const CONTENT_W = PAGE.w - PAGE.margin * 2;

// Standard PDF fonts cover WinAnsi (Latin-1 accents and ñ) but not these typographic glyphs.
export function pdfSafe(text: string): string {
  return text
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00A0\u202F]/g, " ");
}

// svg2pdf needs the SVG attached and sized in absolute units; the live chart is fluid (width="100%").
function prepareSvg(source: SVGSVGElement) {
  const clone = source.cloneNode(true) as SVGSVGElement;
  const box = (source.getAttribute("viewBox") ?? "").split(/\s+/).map(Number);
  const width = box[2] || source.clientWidth || 600;
  const height = box[3] || source.clientHeight || 300;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("font-family", "Helvetica, Arial, sans-serif");
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  // Touch targets for small departments: dashed circles that only matter on screen.
  clone.querySelectorAll("[data-hit]").forEach((node) => node.remove());
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none";
  host.append(clone);
  document.body.append(host);
  return { clone, host, width, height };
}

class Writer {
  y = PAGE.margin;
  constructor(readonly doc: jsPDF) {}

  ensure(height: number) {
    if (this.y + height <= PAGE.h - PAGE.margin) return;
    this.doc.addPage();
    this.y = PAGE.margin;
  }

  text(
    value: string,
    { size = 10, bold = false, color = INK, x = PAGE.margin, width = CONTENT_W, gap = 0 } = {},
  ) {
    const { doc } = this;
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
    const lines = doc.splitTextToSize(pdfSafe(value), width) as string[];
    const lineHeight = size * 0.3528 * 1.35;
    for (const line of lines) {
      this.ensure(lineHeight);
      doc.text(line, x, this.y + size * 0.3528);
      this.y += lineHeight;
    }
    this.y += gap;
  }

  heading(value: string) {
    this.ensure(14);
    this.y += 3;
    this.text(value, { size: 11.5, bold: true, gap: 1.5 });
  }

  rule() {
    this.doc.setDrawColor(LINE).setLineWidth(0.3).line(PAGE.margin, this.y, PAGE.w - PAGE.margin, this.y);
    this.y += 2;
  }
}

function kpiGrid(w: Writer, kpis: ReportModel["kpis"]) {
  const gap = 4;
  const cellW = (CONTENT_W - gap) / 2;
  const cellH = 24;
  for (let i = 0; i < kpis.length; i += 2) {
    w.ensure(cellH + gap);
    const top = w.y;
    kpis.slice(i, i + 2).forEach((kpi, col) => {
      const x = PAGE.margin + col * (cellW + gap);
      w.doc.setDrawColor(LINE).setLineWidth(0.3).roundedRect(x, top, cellW, cellH, 1.5, 1.5);
      w.y = top + 3;
      w.text(kpi.label, { size: 8, color: MUTED, x: x + 3, width: cellW - 6 });
      w.text(kpi.value, { size: 17, bold: true, x: x + 3, width: cellW - 6 });
      w.text(kpi.context, { size: 7.5, color: MUTED, x: x + 3, width: cellW - 6 });
    });
    w.y = top + cellH + gap;
  }
}

async function drawSvg(
  w: Writer,
  svg2pdf: typeof import("svg2pdf.js").svg2pdf,
  source: SVGSVGElement,
  maxHeight: number,
  // Heading and captions are written only once the whole chart is known to fit on the page.
  intro: () => void,
  extra: number,
) {
  const { clone, host, width, height } = prepareSvg(source);
  try {
    const scale = Math.min(CONTENT_W / width, maxHeight / height);
    const drawW = width * scale;
    const drawH = height * scale;
    w.ensure(drawH + extra);
    intro();
    await svg2pdf(clone, w.doc, { x: PAGE.margin + (CONTENT_W - drawW) / 2, y: w.y, width: drawW, height: drawH });
    w.y += drawH + 2;
  } finally {
    host.remove();
  }
}

function legend(w: Writer, items: string[]) {
  w.ensure(6);
  let x = PAGE.margin;
  const y = w.y;
  w.doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(MUTED);
  items.forEach((label, i) => {
    w.doc.setFillColor(MAP_SEQUENTIAL[i] ?? MUTED).rect(x, y, 3.5, 3.5, "F");
    w.doc.text(pdfSafe(label), x + 5, y + 2.8);
    x += 5 + w.doc.getTextWidth(pdfSafe(label)) + 6;
  });
  w.y += 7;
}

function table(w: Writer, rows: ReportModel["breakdowns"][number]["rows"]) {
  const labelW = CONTENT_W - 50;
  const casesX = PAGE.margin + labelW + 28;
  const shareX = PAGE.margin + CONTENT_W;
  const head = (cols: [string, number, "left" | "right"][]) => {
    w.ensure(14);
    w.doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(MUTED);
    for (const [label, x, align] of cols) w.doc.text(label, x, w.y + 3, { align });
    w.y += 5;
    w.rule();
  };
  const header = (): [string, number, "left" | "right"][] => [
    ["Categoría", PAGE.margin, "left"],
    ["Casos", casesX, "right"],
    ["%", shareX, "right"],
  ];
  head(header());
  for (const row of rows) {
    const lines = w.doc.setFont("helvetica", "normal").setFontSize(9).splitTextToSize(pdfSafe(row.label), labelW) as string[];
    const height = lines.length * 4.4 + 1.2;
    if (w.y + height > PAGE.h - PAGE.margin) {
      w.doc.addPage();
      w.y = PAGE.margin;
      head(header());
    }
    w.doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(INK);
    w.doc.text(lines, PAGE.margin, w.y + 3.2);
    w.doc.text(formatInteger(row.cases), casesX, w.y + 3.2, { align: "right" });
    w.doc.text(formatPercent(row.share, 1), shareX, w.y + 3.2, { align: "right" });
    w.y += height;
  }
  w.y += 2;
}

function footers(doc: jsPDF, model: ReportModel) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(MUTED);
    doc.text(pdfSafe(`${model.title} · ${model.scope}`), PAGE.margin, PAGE.h - 8);
    doc.text(`${page} / ${pages}`, PAGE.w - PAGE.margin, PAGE.h - 8, { align: "right" });
  }
}

// Both libraries are dynamic imports so the dashboard bundle never carries them.
export async function renderReportPdf(model: ReportModel, svgs: ReportSvgs): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { svg2pdf } = await import("svg2pdf.js");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setProperties({ title: pdfSafe(`${model.title} - ${model.scope}`), subject: "Casos atendidos por los CEM" });
  const w = new Writer(doc);

  w.text(model.title, { size: 18, bold: true, gap: 1 });
  w.text(model.scope, { size: 12, gap: 0.5 });
  w.text(`Periodo de los datos: ${model.period}`, { size: 9.5, color: MUTED });
  w.text(`Generado el ${model.generatedAt}`, { size: 9.5, color: MUTED, gap: 2 });
  w.rule();

  w.heading("Filtros aplicados");
  w.text(model.filters.map((f) => `${f.label}: ${f.value}`).join("   |   "), { size: 9.5, gap: 2 });

  w.heading("Indicadores");
  kpiGrid(w, model.kpis);

  w.heading("En pocas palabras");
  for (const sentence of model.insights) w.text(`- ${sentence}`, { size: 9.5, gap: 1 });
  if (model.comparisonMonths) w.text(model.comparisonMonths, { size: 8.5, color: MUTED, gap: 1 });

  const trendTitle = "Casos por mes";
  if (svgs.trend) await drawSvg(w, svg2pdf, svgs.trend, 90, () => w.heading(trendTitle), 14);
  else {
    w.heading(trendTitle);
    w.text("El gráfico no estaba visible al generar el reporte.", { size: 9, color: MUTED });
  }

  const mapTitle = "Casos por 100,000 mujeres según departamento";
  const mapIntro = () => {
    w.heading(mapTitle);
    w.text(model.map.caption, { size: 8.5, color: MUTED, gap: 1 });
  };
  if (svgs.map) {
    await drawSvg(w, svg2pdf, svgs.map, 120, mapIntro, 28);
    legend(w, model.map.legend);
  } else {
    mapIntro();
    w.text("El mapa no estaba visible al generar el reporte.", { size: 9, color: MUTED });
  }

  for (const breakdown of model.breakdowns) {
    w.heading(breakdown.title);
    if (breakdown.rows.length === 0) w.text("Sin casos para esta selección.", { size: 9, color: MUTED });
    else table(w, breakdown.rows);
    if (breakdown.note) w.text(breakdown.note, { size: 8, color: MUTED, gap: 1 });
  }

  w.heading("Fuentes");
  for (const source of model.sources) w.text(`- ${source}`, { size: 9 });
  w.heading("Qué muestran estos datos");
  w.text(model.caveat, { size: 9.5 });
  w.heading("Si necesitas ayuda");
  w.text(model.helpline, { size: 9.5 });

  footers(doc, model);
  return doc.output("blob");
}
