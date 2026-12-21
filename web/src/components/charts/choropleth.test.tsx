// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadDepartmentShapes } from "@/data/geo";
import { MAP_SEQUENTIAL } from "@/styles/palette";
import { BarList } from "./BarList";
import { Choropleth } from "./Choropleth";
import { LineChart } from "./LineChart";

afterEach(cleanup);

const shapes = loadDepartmentShapes();
const names = shapes.features.map((f) => f.properties.name);
const breaks = [0, 400, 800, 1200, 1600, 2000];
// Value i*80 walks every class: department 0 is class 0, the last one class 4.
const values = Object.fromEntries(names.map((name, i) => [name, i * 80]));
const format = (v: number) => `${v.toFixed(1)}`;

function setup(props: Partial<Parameters<typeof Choropleth>[0]> = {}) {
  const onSelect = vi.fn();
  render(
    <Choropleth
      shapes={shapes}
      values={values}
      breaks={breaks}
      colors={MAP_SEQUENTIAL}
      selected={null}
      onSelect={onSelect}
      formatValue={format}
      ariaLabel="Mapa de tasas"
      {...props}
    />,
  );
  return { onSelect, map: screen.getByRole("group", { name: "Mapa de tasas" }) };
}

describe("Choropleth", () => {
  it("draws one focusable button per department with the rate in its name", () => {
    const { map } = setup();
    const buttons = within(map).getAllByRole("button");
    expect(buttons).toHaveLength(25);
    const first = names[0] as string;
    const button = within(map).getByRole("button", { name: `${first}: 0.0 casos por 100,000 mujeres` });
    expect(button.getAttribute("tabindex")).toBe("0");
  });

  it("colours each department by the class of its value", () => {
    const { map } = setup();
    const fillOf = (name: string) =>
      within(map).getByRole("button", { name: new RegExp(`^${name}:`) }).getAttribute("fill");
    expect(fillOf(names[0] as string)).toBe(MAP_SEQUENTIAL[0]);
    expect(fillOf(names[24] as string)).toBe(MAP_SEQUENTIAL[4]);
    // 12 * 80 = 960 falls in (800, 1200].
    expect(fillOf(names[12] as string)).toBe(MAP_SEQUENTIAL[2]);
  });

  it("selects on click, Enter and Space", () => {
    const { map, onSelect } = setup();
    const button = within(map).getByRole("button", { name: new RegExp(`^${names[3]}:`) });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: " " });
    expect(onSelect).toHaveBeenCalledTimes(3);
    expect(onSelect).toHaveBeenCalledWith(names[3]);
  });

  it("marks only the selected department as pressed", () => {
    const { map } = setup({ selected: names[5] as string });
    const pressed = within(map)
      .getAllByRole("button")
      .filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(pressed.map((b) => b.getAttribute("aria-label"))).toEqual([
      `${names[5]}: ${format(400)} casos por 100,000 mujeres`,
    ]);
  });

  it("prints the rounded break ranges in the legend", () => {
    setup();
    const legend = screen.getByRole("list", { name: "Leyenda del mapa" });
    const items = within(legend).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["0–400", "400–800", "800–1,200", "1,200–1,600", "1,600–2,000"]);
  });

  it("shows the value of the focused department in a status line", () => {
    const { map } = setup();
    fireEvent.focus(within(map).getByRole("button", { name: new RegExp(`^${names[2]}:`) }));
    expect(screen.getByRole("status").textContent).toContain(`${names[2]}: ${format(160)}`);
  });

  it("keeps the smallest department reachable through a larger hit target", () => {
    const { onSelect } = setup();
    const callout = document.querySelector("[data-hit]");
    expect(callout).not.toBeNull();
    fireEvent.click(callout as Element);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("BarList selection", () => {
  const items = [
    { label: "Cusco", value: 30 },
    { label: "Lima", value: 10 },
  ];
  const renderList = (props: Partial<Parameters<typeof BarList>[0]> = {}) =>
    render(<BarList items={items} formatValue={String} ariaLabel="Ranking" {...props} />);

  it("stays a plain list without onSelect", () => {
    renderList();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("renders rows as buttons that report their label and mark the highlighted one", () => {
    const onSelect = vi.fn();
    renderList({ onSelect, highlight: "Lima" });
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    fireEvent.click(screen.getByRole("button", { name: /Cusco/ }));
    expect(onSelect).toHaveBeenCalledWith("Cusco");
  });
});

describe("LineChart y axis", () => {
  it("leaves room for the widest tick label", () => {
    const { container } = render(
      <LineChart
        ariaLabel="Casos"
        series={[{ id: "a", label: "A", color: "#1c665d", points: [{ x: new Date(Date.UTC(2020, 0, 1)), y: 19500 }, { x: new Date(Date.UTC(2020, 1, 1)), y: 100 }] }]}
        formatX={(d) => String(d.getUTCMonth())}
        formatY={(v) => new Intl.NumberFormat("es-PE").format(v)}
      />,
    );
    const plot = container.querySelector("svg > g[transform]");
    const left = Number(/translate\(([\d.]+)/.exec(plot?.getAttribute("transform") ?? "")?.[1]);
    expect(left).toBeGreaterThanOrEqual("20,000".length * 7 + 8);
  });
});

describe("Choropleth selection styling", () => {
  it("outlines the selected department with the signal color, drawn last", () => {
    const { map } = setup({ selected: names[3] as string });
    const paths = [...map.querySelectorAll("path")];
    const last = paths[paths.length - 1];
    expect(last).toHaveAttribute("aria-pressed", "true");
    expect(last).toHaveAttribute("stroke", "#b4532a");
    expect(last).toHaveAttribute("stroke-width", "2");
  });
});

describe("Choropleth with categories", () => {
  const categories = [
    { key: "alta", label: "Tasa alta", color: "#b3372b" },
    { key: "baja", label: "Tasa baja", color: "#4f9a6a" },
  ];
  const categoryOf = Object.fromEntries(names.map((name, i) => [name, i % 2 === 0 ? "alta" : "baja"]));

  it("fills each department with its category color and names the category", () => {
    const { map } = setup({ categories, categoryOf });
    const first = within(map).getByRole("button", { name: new RegExp(`^${names[0]}:`) });
    expect(first).toHaveAttribute("fill", "#b3372b");
    expect(first.getAttribute("aria-label")).toContain("tasa alta");
  });

  it("uses the category labels in the legend and dims the others when one is picked", () => {
    const { map } = setup({ categories, categoryOf });
    const legend = screen.getByRole("list", { name: "Leyenda del mapa" });
    fireEvent.click(within(legend).getByRole("button", { name: "Tasa baja" }));
    expect(within(map).getByRole("button", { name: new RegExp(`^${names[0]}:`) })).toHaveAttribute("data-dimmed", "true");
    expect(within(map).getByRole("button", { name: new RegExp(`^${names[1]}:`) })).not.toHaveAttribute("data-dimmed");
  });
});

describe("Choropleth callout", () => {
  it("anchors the callout toward the inside of the map so it never sticks out", () => {
    // The eastmost department sits near the right edge: its callout must grow to the left.
    const east = shapes.features
      .map((f) => ({ name: f.properties.name, x: Math.max(...(f.geometry.type === "Polygon" ? f.geometry.coordinates.flat() : f.geometry.coordinates.flat(2)).map((c) => c[0] as number)) }))
      .sort((a, b) => b.x - a.x)[0]?.name as string;
    setup({ selected: east });
    expect(document.querySelector("[data-callout]")).toHaveAttribute("data-anchor", "end");
  });
});
