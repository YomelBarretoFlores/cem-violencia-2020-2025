// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select, type SelectOption } from "./Select";

afterEach(cleanup);

const options: SelectOption[] = [
  { value: "", label: "Todo el país" },
  { value: "AMA", label: "Amazonas" },
  { value: "ANC", label: "Áncash", disabled: true },
  { value: "ARE", label: "Arequipa" },
  { value: "CUS", label: "Cusco" },
];

function Harness({ onChange = () => {}, initial = "" }: { onChange?: (v: string) => void; initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <Select
        id="dep"
        label="Departamento"
        value={value}
        options={options}
        onChange={(v) => {
          onChange(v);
          setValue(v);
        }}
      />
      <button type="button">fuera</button>
    </>
  );
}

const combo = () => screen.getByRole("combobox", { name: "Departamento" });

describe("Select", () => {
  it("names the combobox from its label and shows the selected label", () => {
    render(<Harness initial="CUS" />);
    expect(combo()).toHaveTextContent("Cusco");
    expect(combo()).toHaveAttribute("data-value", "CUS");
    expect(combo()).toHaveAttribute("aria-haspopup", "listbox");
    expect(combo()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("opens on click and on ArrowDown, marking the selected option", () => {
    render(<Harness initial="ARE" />);
    fireEvent.click(combo());
    expect(combo()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox")).toHaveAttribute("id", combo().getAttribute("aria-controls"));
    expect(screen.getByRole("option", { name: "Arequipa" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "Cusco" })).toHaveAttribute("aria-selected", "false");
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Arequipa" }).id);
    fireEvent.click(combo());
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    expect(combo()).toHaveAttribute("aria-expanded", "true");
  });

  it("moves with the arrows, skips disabled options and selects with Enter", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Amazonas" }).id);
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Arequipa" }).id);
    fireEvent.keyDown(combo(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("ARE");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(combo()).toHaveTextContent("Arequipa");
  });

  it("jumps with Home and End", () => {
    render(<Harness initial="AMA" />);
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    fireEvent.keyDown(combo(), { key: "End" });
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Cusco" }).id);
    fireEvent.keyDown(combo(), { key: "Home" });
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Todo el país" }).id);
  });

  it("closes on Escape without changing the value and without bubbling", () => {
    const onChange = vi.fn();
    const onParentKey = vi.fn();
    render(
      <div onKeyDown={onParentKey}>
        <Harness onChange={onChange} initial="CUS" />
      </div>,
    );
    fireEvent.keyDown(combo(), { key: "ArrowDown" });
    fireEvent.keyDown(combo(), { key: "ArrowUp" });
    fireEvent.keyDown(combo(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(combo()).toHaveTextContent("Cusco");
    expect(onParentKey).toHaveBeenCalledTimes(2);
    expect(onParentKey.mock.calls.every(([e]) => e.key !== "Escape")).toBe(true);
  });

  it("jumps to a label by typing, ignoring accents", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.keyDown(combo(), { key: "a" });
    fireEvent.keyDown(combo(), { key: "r" });
    expect(combo()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Arequipa" }).id);
    fireEvent.keyDown(combo(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("ARE");
  });

  it("selects an option on click and ignores disabled ones", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(combo());
    fireEvent.click(screen.getByRole("option", { name: "Áncash" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("option", { name: "Áncash" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("option", { name: "Cusco" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("CUS");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes when clicking outside", () => {
    render(<Harness />);
    fireEvent.click(combo());
    fireEvent.mouseDown(screen.getByRole("button", { name: "fuera" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(combo()).toHaveAttribute("aria-expanded", "false");
  });

  it("does not open when disabled", () => {
    render(<Select id="x" label="Departamento" value="" options={options} onChange={() => {}} disabled />);
    expect(combo()).toHaveAttribute("aria-disabled", "true");
    expect(combo()).toHaveAttribute("tabindex", "-1");
    fireEvent.click(combo());
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
