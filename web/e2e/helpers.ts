import type { Locator } from "@playwright/test";

// Custom selects are comboboxes with a portaled listbox: open one and click its option by label.
export async function choose(combobox: Locator, optionLabel: string | RegExp) {
  await combobox.click();
  await combobox
    .page()
    .getByRole("option", typeof optionLabel === "string" ? { name: optionLabel, exact: true } : { name: optionLabel })
    .click();
}
