// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  BarList,
  ChartFrame,
  DataTable,
  Legend,
  LineChart,
  StackedBarChart,
} from "./index";

afterEach(cleanup);

const d = (y: number, m: number) => new Date(y, m, 1);
const fmtX = (x: Date) => `${x.getFullYear()}-${x.getMonth() + 1}`;
const fmtY = (y: number) => `${y} casos`;

const oneSeries = [
  {
    id: "a",
    label: "Total",
    color: "#1c665d",
    points: [
      { x: d(2020, 0), y: 10 },
      { x: d(2020, 1), y: 20 },
      { x: d(2020, 2), y: null },
      { x: d(2020, 3), y: 40 },
      { x: d(2020, 4), y: 50 },
    ],
  },
];

describe("LineChart", () => {
  const base = { formatX: fmtX, formatY: fmtY, ariaLabel: "Tendencia mensual" };

  it("draws one path per series and splits the line at null points", () => {
    const { container } = render(<LineChart {...base} series={oneSeries} />);
    expect(screen.getByRole("img", { name: "Tendencia mensual" })).toBeInTheDocument();
    const paths = container.querySelectorAll("path[data-series]");
    expect(paths).toHaveLength(1);
    expect(((paths[0]?.getAttribute("d") ?? "").match(/M/g) ?? []).length).toBe(2);
    expect(paths[0]).toHaveAttribute("stroke-width", "2");
  });

  it("shows a legend only with two or more series", () => {
    const { rerender } = render(<LineChart {...base} series={oneSeries} />);
    expect(screen.queryByRole("list", { name: "Leyenda" })).toBeNull();
    rerender(
      <LineChart
        {...base}
        series={[...oneSeries, { ...oneSeries[0] as (typeof oneSeries)[number], id: "b", label: "Otra", color: "#3b6db3" }]}
      />,
    );
    expect(screen.getByRole("list", { name: "Leyenda" })).toBeInTheDocument();
  });

  it("moves the active point with the keyboard and shows the formatted value", () => {
    render(<LineChart {...base} series={oneSeries} />);
    const chart = screen.getByRole("img", { name: "Tendencia mensual" });
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(screen.getByRole("status")).toHaveTextContent("2020-1");
    expect(screen.getByRole("status")).toHaveTextContent("10 casos");
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(screen.getByRole("status")).toHaveTextContent("Sin datos");
    fireEvent.keyDown(chart, { key: "Escape" });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("draws the highlight band when asked", () => {
    const { container } = render(
      <LineChart {...base} series={oneSeries} highlightX={{ from: d(2020, 1), to: d(2020, 3) }} />,
    );
    expect(container.querySelector('rect[fill="#e6f0e9"]')).not.toBeNull();
  });
});

describe("StackedBarChart", () => {
  const keys = [
    { key: "a", label: "Leve", color: "#b3aa9e" },
    { key: "b", label: "Severo", color: "#3b352f" },
  ];
  const props = { keys, formatValue: (v: number) => `${v}`, ariaLabel: "Tipo por riesgo" };

  it("share mode: segments of each category sum to 100 and colors follow keys", () => {
    const { container } = render(
      <StackedBarChart
        {...props}
        categories={[
          { label: "Física", values: { a: 30, b: 10 } },
          { label: "Sexual", values: { b: 5, a: 15 } },
        ]}
      />,
    );
    const rows = container.querySelectorAll("[data-category]");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const sum = [...row.querySelectorAll("[data-share]")].reduce(
        (s, el) => s + Number(el.getAttribute("data-share")),
        0,
      );
      expect(sum).toBeCloseTo(100, 5);
    }
    const second = rows[1] as Element;
    expect(second.querySelector('[data-key="a"]')).toHaveStyle({ backgroundColor: "#b3aa9e" });
    expect(second.querySelector('[data-key="b"]')).toHaveStyle({ backgroundColor: "#3b352f" });
  });

  it("shows a tooltip with value and share on focus", () => {
    render(
      <StackedBarChart {...props} categories={[{ label: "Física", values: { a: 30, b: 10 } }]} />,
    );
    const seg = screen.getByRole("img", { name: /Física.*Leve.*30/ });
    fireEvent.focus(seg);
    expect(screen.getByRole("status")).toHaveTextContent("Leve");
    expect(screen.getByRole("status")).toHaveTextContent("75");
  });
});

describe("BarList", () => {
  it("sorts descending and respects maxItems", () => {
    render(
      <BarList
        ariaLabel="Edad"
        formatValue={(v) => `${v}`}
        maxItems={2}
        items={[
          { label: "uno", value: 1 },
          { label: "tres", value: 3 },
          { label: "dos", value: 2 },
        ]}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Edad" })).getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("data-label"))).toEqual(["tres", "dos"]);
    expect(items[0]).toHaveTextContent("3");
  });
});

describe("Legend", () => {
  it("lists every label", () => {
    render(<Legend items={[{ label: "Leve", color: "#b3aa9e" }, { label: "Severo", color: "#3b352f" }]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Severo")).toBeInTheDocument();
  });
});

describe("DataTable", () => {
  it("renders caption, headers and formatted cells", () => {
    render(
      <DataTable
        caption="Casos por año"
        columns={[
          { key: "y", label: "Año" },
          { key: "n", label: "Casos", align: "right", format: (v) => `${v} c.` },
        ]}
        rows={[{ y: 2020, n: 5 }]}
      />,
    );
    expect(screen.getByRole("table", { name: "Casos por año" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Casos" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "5 c." })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2020" })).toBeInTheDocument();
  });
});

describe("ChartFrame", () => {
  it("toggles between chart and table with aria-pressed", () => {
    render(
      <ChartFrame title="Tendencia" table={<p>la tabla</p>}>
        <p>el gráfico</p>
      </ChartFrame>,
    );
    expect(screen.getByText("el gráfico")).toBeInTheDocument();
    const btn = screen.getByRole("button", { name: "Ver tabla" });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(btn);
    expect(screen.getByText("la tabla")).toBeInTheDocument();
    expect(screen.queryByText("el gráfico")).toBeNull();
    const back = screen.getByRole("button", { name: "Ver gráfico" });
    expect(back).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(back);
    expect(screen.getByText("el gráfico")).toBeInTheDocument();
  });
});

describe("LineChart labels on narrow widths", () => {
  it("flips a right-aligned annotation to the left when it does not fit before the edge", () => {
    const { container } = render(
      <LineChart formatX={fmtX} formatY={fmtY} ariaLabel="Tendencia" series={oneSeries} annotations={[{ x: d(2020, 4), label: "Año 2025" }]} />,
    );
    const text = container.querySelector("[data-annotation] text");
    expect(text).toHaveAttribute("text-anchor", "end");
  });
});

describe("DataTable stacked on phones", () => {
  it("labels every cell with its column and keeps table roles when stacked", () => {
    render(
      <DataTable
        stack
        caption="Modelos"
        columns={[{ key: "m", label: "Modelo" }, { key: "f", label: "Macro-F1", align: "right" }]}
        rows={[{ m: "KNN", f: 0.44 }]}
      />,
    );
    const table = screen.getByRole("table", { name: "Modelos" });
    expect(table).toHaveClass("table-stack");
    const cell = screen.getByRole("cell", { name: "0.44" });
    expect(cell).toHaveAttribute("data-label", "Macro-F1");
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
  });
});
