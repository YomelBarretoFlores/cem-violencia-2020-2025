import { expect, test, type Page } from "@playwright/test";
import { choose } from "./helpers";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url.replace(/^\/(?=\?|$)/, "/explorar"));
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

// Below lg the four questions live in a drawer behind the "Filtros" button.
const filtersButton = (page: Page) => page.getByRole("button", { name: /^Filtros/ });

async function chooseFilter(page: Page, question: string, value: string) {
  if (!(await filtersButton(page).isVisible())) {
    await choose(page.getByRole("combobox", { name: question }), value);
    return;
  }
  await filtersButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  await choose(dialog.getByRole("combobox", { name: question }), value);
  await dialog.getByRole("button", { name: "Aplicar" }).click();
}

const kpi = (page: Page, label: string) =>
  page.getByRole("region", { name: "Indicadores" }).locator("dl").filter({ hasText: label });

test("defaults to the latest year for the whole country", async ({ page }) => {
  await open(page, "/");
  if (await filtersButton(page).isVisible()) await expect(filtersButton(page)).toHaveAccessibleName("Filtros");
  else await expect(page.getByRole("combobox", { name: "Año de atención" })).toHaveAttribute("data-value", "2025");
  await expect(kpi(page, "Casos atendidos")).toContainText("141,808");
});

test("a filter changes the figures and the shareable URL", async ({ page }) => {
  await open(page, "/");
  await chooseFilter(page, "Departamento", "Cusco");
  await expect(page).toHaveURL(/departamento=Cusco/);
  // Cross-checked against data/processed/clean.parquet.
  await expect(kpi(page, "Casos atendidos")).toContainText("9,190");
  await expect(kpi(page, "Con riesgo severo")).toContainText("17%");
  await expect(page.getByRole("region", { name: "Lo destacado de tu selección" })).toContainText("en 2025 en Cusco");

  await page.getByRole("button", { name: "Quitar Cusco" }).click();
  await expect(page).not.toHaveURL(/departamento/);
});

test("restores the selection from the URL", async ({ page }) => {
  await open(page, "/?anio=2021&tipo=Sexual");
  await expect(page.getByRole("list", { name: "Filtros activos" })).toContainText("Violencia sexual");
  if (!(await filtersButton(page).isVisible()))
    await expect(page.getByRole("combobox", { name: "Tipo de violencia" })).toHaveAttribute("data-value", "Sexual");
  await expect(kpi(page, "Casos atendidos")).toContainText("ene–mar y jul–dic");
});

test("without a year the rate and comparison ask for one", async ({ page }) => {
  await open(page, "/?anio=todos");
  await expect(kpi(page, "Casos atendidos")).toContainText("798,329");
  await expect(kpi(page, "Casos por 100,000 mujeres")).toContainText("Elige un año");
});

test("every chart can be read as a table", async ({ page }) => {
  await open(page, "/");
  // The card title is now a generated finding, so the card is found by its data-report hook.
  const trend = page.locator('[data-report="trend"]');
  await trend.getByRole("button", { name: "Ver tabla" }).click();
  await expect(trend.getByRole("table")).toContainText("Sin datos");
  await trend.getByRole("button", { name: "Ver gráfico" }).click();
  await expect(trend.getByRole("img")).toBeVisible();
});
