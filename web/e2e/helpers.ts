import type { Locator, Page } from "@playwright/test";

// Custom selects are comboboxes with a portaled listbox: open one and click its option by label.
export async function choose(combobox: Locator, optionLabel: string | RegExp) {
  await combobox.click();
  await combobox
    .page()
    .getByRole("option", typeof optionLabel === "string" ? { name: optionLabel, exact: true } : { name: optionLabel })
    .click();
}

// The site sections: in the header on wide screens, behind the "Abrir menú" button on phones.
export async function sections(page: Page): Promise<Locator> {
  const button = page.getByRole("button", { name: "Abrir menú" });
  if (await button.isVisible()) await button.click();
  return page.getByRole("navigation", { name: "Secciones" });
}
