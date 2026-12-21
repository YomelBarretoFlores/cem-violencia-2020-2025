// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCubeBase } from "@/data/artifacts";
import { defaultSelection, selectionDomain, type Selection } from "@/domain";
import { FilterBar } from "./FilterBar";

afterEach(cleanup);

const domain = selectionDomain(loadCubeBase());
const months = Object.fromEntries(domain.years.map((y) => [y, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]));

function Harness({ onChange }: { onChange?: (patch: Partial<Selection>) => void }) {
  const [selection, setSelection] = useState(defaultSelection(domain));
  return (
    <FilterBar
      domain={domain}
      monthsByYear={months}
      selection={selection}
      onChange={(patch) => {
        onChange?.(patch);
        setSelection((s) => ({ ...s, ...patch }));
      }}
      onReset={() => setSelection(defaultSelection(domain))}
    />
  );
}

const choose = (combobox: HTMLElement, label: string) => {
  fireEvent.click(combobox);
  fireEvent.click(screen.getByRole("option", { name: label }));
};

const openDrawer = () => {
  fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
  return screen.getByRole("dialog", { name: "Filtros" });
};

describe("mobile filter drawer", () => {
  it("opens as a modal dialog, locks the page scroll and focuses its first field", () => {
    render(<Harness />);
    const dialog = openDrawer();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");
    expect(within(dialog).getByRole("combobox", { name: "Año de atención" })).toHaveFocus();
  });

  it("closes with Escape, gives the scroll back and returns focus to the button", () => {
    render(<Harness />);
    const button = screen.getByRole("button", { name: /^Filtros/ });
    button.focus();
    openDrawer();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(button).toHaveFocus();
  });

  it("keeps Tab inside the dialog", () => {
    render(<Harness />);
    const dialog = openDrawer();
    const last = within(dialog).getByRole("button", { name: "Aplicar" });
    last.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(within(dialog).getByRole("button", { name: "Cerrar" })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("applies the draft only on Aplicar", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const dialog = openDrawer();
    choose(within(dialog).getByRole("combobox", { name: "Departamento" }), "Cusco");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ department: "Cusco" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("discards the draft when closed without applying", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const dialog = openDrawer();
    choose(within(dialog).getByRole("combobox", { name: "Departamento" }), "Cusco");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("Restablecer puts the draft back to the default", () => {
    render(<Harness />);
    const dialog = openDrawer();
    const where = within(dialog).getByRole("combobox", { name: "Departamento" });
    choose(where, "Cusco");
    fireEvent.click(within(dialog).getByRole("button", { name: "Restablecer" }));
    expect(where).toHaveAttribute("data-value", "");
  });

  it("shows the count of active filters on the button and one removable chip each", () => {
    render(<Harness />);
    const button = screen.getByRole("button", { name: /^Filtros/ });
    expect(button).toHaveAccessibleName("Filtros");
    const dialog = openDrawer();
    choose(within(dialog).getByRole("combobox", { name: "Departamento" }), "Cusco");
    choose(within(dialog).getByRole("combobox", { name: "Tipo de violencia" }), "Física");
    fireEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));
    expect(screen.getByRole("button", { name: "Filtros, 2 activos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar Cusco" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar Violencia física" })).toBeInTheDocument();
  });
});
