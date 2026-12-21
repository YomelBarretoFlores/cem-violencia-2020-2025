// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Users } from "lucide-react";
import { AnimatedNumber } from "./AnimatedNumber";
import { Stat } from "./Stat";

describe("cn", () => {
  it("keeps a type-scale size next to a text color", () => {
    expect(cn("text-caption", "text-ink-muted")).toBe("text-caption text-ink-muted");
    expect(cn("text-caption", "text-body")).toBe("text-body");
  });

  it("merges conflicting Tailwind classes, last wins", () => {
    expect(cn("px-2 text-sm", false, "px-4")).toBe("text-sm px-4");
  });
});

describe("Card", () => {
  it("is a region named by its title", () => {
    render(
      <Card title="Casos por mes" description="Meses comunes">
        contenido
      </Card>,
    );
    const region = screen.getByRole("region", { name: "Casos por mes" });
    expect(region).toHaveTextContent("Meses comunes");
    expect(screen.getByRole("heading", { level: 3, name: "Casos por mes" })).toBeInTheDocument();
  });
});

describe("Stat", () => {
  it("shows label, value and context", () => {
    render(<Stat label="Casos" value="798 329" context="2020–2025" />);
    const term = screen.getByText("Casos");
    expect(term.tagName).toBe("DT");
    expect(screen.getByText("798 329").tagName).toBe("DD");
    expect(screen.getByText("2020–2025")).toBeInTheDocument();
  });
});

describe("Chip", () => {
  it("renders a removable chip with an accessible remove button", () => {
    let removed = false;
    render(<Chip label="Lima" onRemove={() => (removed = true)} />);
    screen.getByRole("button", { name: "Quitar Lima" }).click();
    expect(removed).toBe(true);
  });
});

describe("Card heading level", () => {
  it("can nest under a section heading", () => {
    render(
      <Card title="Dentro de un capítulo" headingLevel="h4">
        x
      </Card>,
    );
    expect(screen.getByRole("heading", { level: 4, name: "Dentro de un capítulo" })).toBeInTheDocument();
  });
});

describe("AnimatedNumber", () => {
  it("shows the final value on first render", () => {
    render(<AnimatedNumber value={141808} format={(n) => Math.round(n).toLocaleString("en-US")} />);
    expect(screen.getByText("141,808")).toBeInTheDocument();
  });
  it("settles on the new value after a change", async () => {
    const format = (n: number) => String(Math.round(n));
    const { rerender } = render(<AnimatedNumber value={10} format={format} />);
    rerender(<AnimatedNumber value={90} format={format} />);
    expect(await screen.findByText("90", {}, { timeout: 2000 })).toBeInTheDocument();
  });
});

describe("Stat with icon and chart", () => {
  it("renders the chart slot and keeps the icon out of the accessible name", () => {
    render(<Stat label="Casos con icono" value="12" icon={Users} chart={<svg data-testid="spark" />} />);
    expect(screen.getByTestId("spark")).toBeInTheDocument();
    expect(screen.getByText("Casos con icono").closest("dt")).toHaveTextContent(/^Casos con icono$/);
  });
});
