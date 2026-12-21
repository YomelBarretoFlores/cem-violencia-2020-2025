// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Stat } from "./Stat";

describe("cn", () => {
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
