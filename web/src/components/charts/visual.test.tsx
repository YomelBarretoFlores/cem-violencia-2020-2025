// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadDepartmentShapes } from "@/data/geo";
import { MAP_SEQUENTIAL } from "@/styles/palette";
import { BarList } from "./BarList";
import { ChartFrame } from "./ChartFrame";
import { Choropleth } from "./Choropleth";
import { ColumnCompare } from "./ColumnCompare";
import { LineChart } from "./LineChart";
import { ACCENT, MUTED } from "./theme";

afterEach(cleanup);

const bars = () => [...document.querySelectorAll<HTMLElement>("[data-bar]")];
const items = [
  { label: "Lima", value: 30 },
  { label: "Cusco", value: 20 },
  { label: "Puno", value: 10 },
  { label: "Tacna", value: 5 },
];

describe("BarList accent rule", () => {
  const props = { items, formatValue: String, ariaLabel: "Ranking" };

  it("first: only the largest bar is accent, the rest muted", () => {
    render(<BarList {...props} accent="first" />);
    expect(bars().map((b) => b.style.backgroundColor)).toEqual([ACCENT, MUTED, MUTED, MUTED].map(toRgb));
  });

  it("highlight: only the highlighted bar is accent", () => {
    render(<BarList {...props} accent="highlight" highlight="Puno" />);
    expect(bars().map((b) => b.style.backgroundColor)).toEqual([MUTED, MUTED, ACCENT, MUTED].map(toRgb));
  });

  it("none: every bar is muted", () => {
    render(<BarList {...props} accent="none" />);
    expect(new Set(bars().map((b) => b.style.backgroundColor))).toEqual(new Set([toRgb(MUTED)]));
  });

  it("prints every value next to its bar", () => {
    render(<BarList {...props} accent="first" />);
    const row = document.querySelector('[data-label="Cusco"]') as HTMLElement;
    expect(within(row).getByText("20")).toBeInTheDocument();
  });

  it("shows the top N and a toggle to see all", () => {
    render(<BarList {...props} limit={2} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const toggle = screen.getByRole("button", { name: "Ver todas (4)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Ver menos" })).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps the highlighted row visible when it is outside the limit", () => {
    render(<BarList {...props} limit={2} highlight="Tacna" />);
    expect(document.querySelector('[data-label="Tacna"]')).not.toBeNull();
  });

  it("has no toggle when everything fits", () => {
    render(<BarList {...props} limit={10} />);
    expect(screen.queryByRole("button", { name: /Ver/ })).toBeNull();
  });
});

function toRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

describe("LineChart annotations and bands", () => {
  const d = (m: number) => new Date(Date.UTC(2020, m, 1));
  const series = [
    {
      id: "a",
      label: "Total",
      color: "#1c665d",
      points: [0, 1, 2, 3, 4, 5, 6, 7].map((m) => ({ x: d(m), y: m === 3 || m === 4 ? null : m * 10 })),
    },
  ];
  const base = { series, ariaLabel: "Casos", formatX: (x: Date) => String(x.getUTCMonth()), formatY: String };

  it("draws a vertical rule and a short label per annotation", () => {
    const { container } = render(<LineChart {...base} annotations={[{ x: d(2), label: "Inicio" }]} />);
    const g = container.querySelector("[data-annotation]");
    expect(g?.querySelector("line")).not.toBeNull();
    expect(g).toHaveTextContent("Inicio");
  });

  it("wraps long labels into at most two lines", () => {
    const { container } = render(
      <LineChart
        {...base}
        annotations={[{ x: d(2), label: "Brecha de registro durante el confinamiento nacional por la pandemia" }]}
      />,
    );
    const lines = container.querySelectorAll("[data-annotation] tspan");
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeLessThanOrEqual(2);
  });

  it("anchors the label on the chosen side of the rule", () => {
    const { container } = render(
      <LineChart
        {...base}
        annotations={[
          { x: d(2), label: "Izq", align: "left" },
          { x: d(5), label: "Der", align: "right" },
        ]}
      />,
    );
    const anchors = [...container.querySelectorAll("[data-annotation] text")].map((t) => t.getAttribute("text-anchor"));
    expect(anchors).toEqual(["end", "start"]);
  });

  it("draws a circled letter instead of the label when a marker is given", () => {
    const { container } = render(<LineChart {...base} annotations={[{ x: d(2), label: "Inicio", marker: "A" }]} />);
    const g = container.querySelector("[data-annotation]");
    expect(g?.querySelector("circle")).not.toBeNull();
    expect(g).toHaveTextContent("A");
    expect(g?.querySelector("title")).toHaveTextContent("Inicio");
    expect(g?.textContent).not.toContain("Inicio".concat("Inicio"));
  });

  it("fills a band with its label and keeps the gap in the line", () => {
    const { container } = render(<LineChart {...base} bands={[{ from: d(3), to: d(4), label: "Sin registros" }]} />);
    const band = container.querySelector("[data-band]");
    expect(band?.querySelector("rect")).not.toBeNull();
    expect(band).toHaveTextContent("Sin registros");
    const path = container.querySelector("path[data-series]");
    expect(((path?.getAttribute("d") ?? "").match(/M/g) ?? []).length).toBe(2);
  });

  it("skips annotations outside the plotted range", () => {
    const { container } = render(<LineChart {...base} annotations={[{ x: new Date(Date.UTC(2030, 0, 1)), label: "Fuera" }]} />);
    expect(container.querySelector("[data-annotation]")).toBeNull();
  });
});

describe("ColumnCompare", () => {
  const cols = [
    { label: "2023", value: 100 },
    { label: "2024", value: 140 },
    { label: "2025", value: 120 },
  ];
  const props = { items: cols, formatValue: (v: number) => `${v} casos`, ariaLabel: "Casos por año" };
  const colors = () =>
    [...document.querySelectorAll<HTMLElement>("[data-column]")].map((c) => c.style.backgroundColor);

  it("highlights the largest column by default and mutes the rest", () => {
    render(<ColumnCompare {...props} />);
    expect(colors()).toEqual([MUTED, ACCENT, MUTED].map(toRgb));
  });

  it("highlights the asked label, or none with null", () => {
    const { rerender } = render(<ColumnCompare {...props} highlight="2023" />);
    expect(colors()).toEqual([ACCENT, MUTED, MUTED].map(toRgb));
    rerender(<ColumnCompare {...props} highlight={null} />);
    expect(new Set(colors())).toEqual(new Set([toRgb(MUTED)]));
  });

  it("prints values above and labels below each column", () => {
    render(<ColumnCompare {...props} />);
    const item = document.querySelector('[data-label="2024"]') as HTMLElement;
    expect(item).toHaveTextContent("140 casos");
    expect(item).toHaveTextContent("2024");
    expect(screen.getByRole("list", { name: "Casos por año" })).toBeInTheDocument();
  });

  it("switches metric through the segmented tabs", () => {
    const onTabChange = vi.fn();
    render(
      <ColumnCompare
        {...props}
        tabs={[
          { id: "cases", label: "Casos" },
          { id: "rate", label: "Tasa" },
        ]}
        activeTab="cases"
        onTabChange={onTabChange}
      />,
    );
    expect(screen.getByRole("button", { name: "Casos" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Tasa" }));
    expect(onTabChange).toHaveBeenCalledWith("rate");
  });
});

describe("ChartFrame", () => {
  it("shows a kicker and a finding headline", () => {
    render(
      <ChartFrame title="Los casos bajaron" kicker="Evolución" finding table={<p>tabla</p>}>
        <p>grafico</p>
      </ChartFrame>,
    );
    expect(screen.getByText("Evolución")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Los casos bajaron" })).toHaveClass("font-serif");
  });

  it("renders a skeleton with min-height instead of the chart while loading", () => {
    render(
      <ChartFrame title="Cargando" loading minHeight={200} table={<p>tabla</p>}>
        <p>grafico</p>
      </ChartFrame>,
    );
    expect(screen.queryByText("grafico")).toBeNull();
    expect(screen.getByTestId("skeleton")).toHaveStyle({ minHeight: "200px" });
  });
});

describe("Choropleth class chips", () => {
  const shapes = loadDepartmentShapes();
  const names = shapes.features.map((f) => f.properties.name);
  const values = Object.fromEntries(names.map((name, i) => [name, i * 80]));
  const renderMap = () =>
    render(
      <Choropleth
        shapes={shapes}
        values={values}
        breaks={[0, 400, 800, 1200, 1600, 2000]}
        colors={MAP_SEQUENTIAL}
        selected={null}
        onSelect={vi.fn()}
        formatValue={String}
        ariaLabel="Mapa"
      />,
    );
  const dimmed = () => document.querySelectorAll('path[data-dimmed="true"]').length;

  it("renders each class as a button with its range", () => {
    renderMap();
    const legend = screen.getByRole("list", { name: "Leyenda del mapa" });
    const chips = within(legend).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["0–400", "400–800", "800–1,200", "1,200–1,600", "1,600–2,000"]);
    expect(chips.every((c) => c.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("dims the departments outside the pressed class and clears on a second press", () => {
    renderMap();
    const chip = screen.getByRole("button", { name: "400–800" });
    expect(dimmed()).toBe(0);
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    // values 400..720 (i = 5..9) are class 1: five departments stay, twenty are dimmed.
    expect(dimmed()).toBe(20);
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(dimmed()).toBe(0);
  });

  it("gives the pressed chip a 2px ink outline", () => {
    renderMap();
    expect(screen.getByRole("button", { name: "0–400" }).className).toContain("aria-pressed:outline-ink");
  });
});
