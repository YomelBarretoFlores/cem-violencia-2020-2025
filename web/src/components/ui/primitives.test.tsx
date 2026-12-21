// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatChange } from "@/lib/format";
import { AnnotationList } from "./AnnotationList";
import { Card } from "./Card";
import { Delta } from "./Delta";
import { Details } from "./Details";
import { Emphasis } from "./Emphasis";
import { FeatureCard } from "./FeatureCard";
import { FindingHeading } from "./FindingHeading";
import { Kicker } from "./Kicker";
import { SegmentedControl } from "./SegmentedControl";
import { Skeleton } from "./Skeleton";
import { Stat } from "./Stat";

afterEach(cleanup);

describe("Kicker", () => {
  it("is a small uppercase accent label", () => {
    render(<Kicker>Evolución</Kicker>);
    const el = screen.getByText("Evolución");
    expect(el).toHaveClass("uppercase", "text-accent");
  });
});

describe("FindingHeading", () => {
  it("renders kicker, serif headline at the asked level and a lead with emphasis", () => {
    render(
      <FindingHeading
        kicker="Evolución"
        title="Los casos subieron"
        as="h3"
        lead={
          <>
            Se atendieron <Emphasis>141,808</Emphasis> casos.
          </>
        }
      />,
    );
    const heading = screen.getByRole("heading", { level: 3, name: "Los casos subieron" });
    expect(heading).toHaveClass("font-serif");
    expect(screen.getByText("Evolución")).toBeInTheDocument();
    expect(screen.getByText("141,808").tagName).toBe("STRONG");
  });

  it("defaults to h2 and omits kicker and lead when absent", () => {
    render(<FindingHeading title="Solo título" />);
    expect(screen.getByRole("heading", { level: 2, name: "Solo título" })).toBeInTheDocument();
    expect(screen.queryByText("Evolución")).toBeNull();
  });
});

describe("Delta", () => {
  it("states the direction in words next to the signed change and the reference", () => {
    render(<Delta change={0.034} reference="2024 (ene–dic)" />);
    const el = screen.getByTestId("delta");
    expect(el).toHaveTextContent(`${formatChange(0.034)} frente a 2024 (ene–dic)`);
    expect(el).toHaveTextContent("Sube");
    expect(el).toHaveAttribute("data-direction", "up");
  });

  it("describes a decrease", () => {
    render(<Delta change={-0.05} reference="2024" />);
    expect(screen.getByTestId("delta")).toHaveTextContent("Baja");
    expect(screen.getByTestId("delta")).toHaveAttribute("data-direction", "down");
  });

  it("is neutral and flat below 1%", () => {
    render(<Delta change={-0.002} reference="2024 (ene–dic)" />);
    const el = screen.getByTestId("delta");
    expect(el).toHaveAttribute("data-direction", "flat");
    expect(el).toHaveTextContent("Casi igual");
    // No icon when flat: a dash next to a minus sign reads as a double negative.
    expect(el.querySelector("svg")).toBeNull();
    expect(el).toHaveTextContent(`${formatChange(-0.002)} frente a 2024 (ene–dic)`);
  });

  it("shows the direction word on screen, not only to screen readers", () => {
    render(<Delta change={0.05} reference="2024" />);
    expect(screen.getByText("Sube")).not.toHaveClass("sr-only");
  });

  it("never uses alarm colors, whatever the sign", () => {
    for (const change of [0.2, -0.2]) {
      const { container, unmount } = render(<Delta change={change} reference="2024" />);
      expect(container.innerHTML).not.toMatch(/green|red|rose|emerald|lime/);
      unmount();
    }
  });
});

describe("Skeleton", () => {
  it("reserves the height and announces that it is busy", () => {
    render(<Skeleton minHeight={180} label="Cargando gráfico" />);
    const el = screen.getByLabelText("Cargando gráfico");
    expect(el).toHaveAttribute("aria-busy", "true");
    expect(el).toHaveStyle({ minHeight: "180px" });
  });

  it("only animates when motion is allowed", () => {
    render(<Skeleton />);
    expect(screen.getByTestId("skeleton")).toHaveClass("motion-safe:animate-pulse");
  });
});

describe("Details", () => {
  it("is a closed details element with a summary", () => {
    render(<Details summary="¿Qué es una tasa?">Casos por 100,000 mujeres.</Details>);
    const summary = screen.getByText("¿Qué es una tasa?");
    expect(summary.tagName).toBe("SUMMARY");
    expect(summary.closest("details")).not.toHaveAttribute("open");
  });
});

describe("Stat anatomy", () => {
  it("shows label, display value, unit, delta, comparison and context", () => {
    render(
      <Stat
        label="Casos por 100,000 mujeres"
        value="818.3"
        unit="por 100 mil"
        delta={<Delta change={0.01} reference="2024" />}
        comparison="Nacional: 700.0"
        context="Año 2025"
      />,
    );
    const value = screen.getByText("818.3");
    expect(value).toHaveAttribute("data-display");
    expect(value).toHaveTextContent("818.3por 100 mil");
    expect(screen.getByText("por 100 mil")).toBeInTheDocument();
    expect(screen.getByTestId("delta")).toBeInTheDocument();
    expect(screen.getByText("Nacional: 700.0")).toBeInTheDocument();
    expect(screen.getByText("Año 2025")).toBeInTheDocument();
  });

  it("renders text values (names) without the nowrap display style", () => {
    render(<Stat label="Departamento" value="Madre de Dios" size="text" />);
    expect(screen.getByText("Madre de Dios")).not.toHaveAttribute("data-display");
  });
});

describe("SegmentedControl", () => {
  const options = [
    { id: "a", label: "Casos" },
    { id: "b", label: "Tasa" },
    { id: "c", label: "Riesgo" },
  ];

  it("marks the active option as pressed and reports clicks", () => {
    const onChange = vi.fn();
    render(<SegmentedControl ariaLabel="Métrica" options={options} value="b" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Tasa" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Casos" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Riesgo" }));
    expect(onChange).toHaveBeenCalledWith("c");
  });

  it("moves with the arrow keys and wraps around", () => {
    const onChange = vi.fn();
    render(<SegmentedControl ariaLabel="Métrica" options={options} value="c" onChange={onChange} />);
    const active = screen.getByRole("button", { name: "Riesgo" });
    fireEvent.keyDown(active, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("a");
    fireEvent.keyDown(active, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("b");
  });

  it("keeps a single tab stop on the active option", () => {
    render(<SegmentedControl ariaLabel="Métrica" options={options} value="a" onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Métrica" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Casos" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "Tasa" })).toHaveAttribute("tabindex", "-1");
  });
});

describe("FeatureCard", () => {
  it("is a region named by its serif title with kicker, key fact and body", () => {
    render(
      <FeatureCard kicker="Departamento seleccionado" title="Ayacucho" fact="Puesto 3 de 25">
        <p>Detalle</p>
      </FeatureCard>,
    );
    const region = screen.getByRole("region", { name: "Ayacucho" });
    expect(region).toHaveTextContent("Departamento seleccionado");
    expect(region).toHaveTextContent("Puesto 3 de 25");
    expect(region).toHaveTextContent("Detalle");
    expect(screen.getByRole("heading", { name: "Ayacucho" })).toHaveClass("font-serif");
  });
});

describe("AnnotationList", () => {
  it("lists each marker with its title and note", () => {
    render(
      <AnnotationList
        items={[
          { marker: "A", title: "Brecha de 2020", note: "No hay registros de abril a junio." },
          { marker: "B", title: "Cae en el tercer trimestre" },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("A");
    expect(items[0]).toHaveTextContent("Brecha de 2020");
    expect(items[0]).toHaveTextContent("No hay registros de abril a junio.");
    expect(items[1]).toHaveTextContent("B");
  });
});

describe("Card finding style", () => {
  it("renders kicker and a serif heading while staying a named region", () => {
    render(
      <Card title="Hallazgo" kicker="Dónde" finding>
        x
      </Card>,
    );
    expect(screen.getByRole("region", { name: "Hallazgo" })).toHaveTextContent("Dónde");
    expect(screen.getByRole("heading", { level: 3, name: "Hallazgo" })).toHaveClass("font-serif");
  });
});
