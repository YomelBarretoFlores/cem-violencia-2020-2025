// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BarList, LineChart, Sparkline } from "./index";

afterEach(cleanup);

const d = (m: number) => new Date(2020, m, 1);
const pts = [
  { x: d(0), y: 10 },
  { x: d(1), y: null },
  { x: d(2), y: 30 },
  { x: d(3), y: 20 },
];
const base = { formatX: (x: Date) => String(x.getMonth()), formatY: (y: number) => `${y}`, ariaLabel: "Tendencia" };
const one = [{ id: "a", label: "Total", color: "#1c665d", points: pts }];

describe("Sparkline", () => {
  it("renders a line path and a filled end dot, hidden from AT without a label", () => {
    const { container } = render(<Sparkline values={[1, 3, 2, 5]} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("path.chart-draw")).not.toBeNull();
    expect(container.querySelector("circle[data-end]")).not.toBeNull();
  });

  it("is an image with a label when ariaLabel is given and survives nulls", () => {
    render(<Sparkline values={[null, 2, null, 4, null]} ariaLabel="Tendencia corta" />);
    expect(screen.getByRole("img", { name: "Tendencia corta" })).toBeInTheDocument();
  });
});

describe("LineChart premium marks", () => {
  it("draws a flat area with fill-opacity and start/end dots for one series", () => {
    const { container } = render(<LineChart {...base} series={one} />);
    const area = container.querySelector("path[data-area]");
    expect(area).toHaveAttribute("fill-opacity", "0.09");
    expect(container.querySelector("circle[data-start]")).toHaveAttribute("fill", "#fdfcfa");
    expect(container.querySelector("circle[data-end]")).toHaveAttribute("fill", "#1c665d");
  });

  it("removes the area with area={false}", () => {
    const { container } = render(<LineChart {...base} series={one} area={false} />);
    expect(container.querySelector("path[data-area]")).toBeNull();
  });

  it("fills annotation markers with the signal color", () => {
    const { container } = render(<LineChart {...base} series={one} annotations={[{ x: d(2), label: "Inicio", marker: "A" }]} />);
    expect(container.querySelector("[data-annotation] circle")).toHaveAttribute("fill", "#b4532a");
  });
});

describe("BarList item color", () => {
  it("uses an item's own color over the accent rule", () => {
    const { container } = render(
      <BarList ariaLabel="Formas" formatValue={String} accent="first" items={[{ label: "A", value: 2 }, { label: "B", value: 1, color: "#3b6db3" }]} />,
    );
    const bars = container.querySelectorAll("[data-bar]");
    expect(bars[1]).toHaveStyle({ backgroundColor: "#3b6db3" });
  });
});
