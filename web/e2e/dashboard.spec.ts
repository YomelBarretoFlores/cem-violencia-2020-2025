import { expect, test, type Page } from "@playwright/test";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

const kpi = (page: Page, label: string) =>
  page.getByRole("region", { name: "Indicadores" }).locator("dl").filter({ hasText: label });

test("defaults to the latest year for the whole country", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByLabel("Año", { exact: true })).toHaveValue("2025");
  await expect(kpi(page, "Casos atendidos")).toContainText("141,808");
});

test("a filter changes the figures and the shareable URL", async ({ page }) => {
  await open(page, "/");
  await page.getByLabel("Departamento", { exact: true }).selectOption("Cusco");
  await expect(page).toHaveURL(/departamento=Cusco/);
  // Cross-checked against data/processed/clean.parquet.
  await expect(kpi(page, "Casos atendidos")).toContainText("9,190");
  await expect(kpi(page, "Con riesgo severo")).toContainText("17%");
  await expect(page.getByRole("region", { name: "En pocas palabras" })).toContainText("en 2025 en Cusco");

  await page.getByRole("button", { name: "Quitar Cusco" }).click();
  await expect(page).not.toHaveURL(/departamento/);
});

test("restores the selection from the URL", async ({ page }) => {
  await open(page, "/?anio=2021&tipo=Sexual");
  await expect(page.getByLabel("Tipo de violencia", { exact: true })).toHaveValue("Sexual");
  await expect(kpi(page, "Variación anual")).toContainText("ene–mar y jul–dic");
});

test("without a year the rate and comparison ask for one", async ({ page }) => {
  await open(page, "/?anio=todos");
  await expect(kpi(page, "Casos atendidos")).toContainText("798,329");
  await expect(kpi(page, "Casos por 100,000 mujeres")).toContainText("Elige un año");
});

test("every chart can be read as a table", async ({ page }) => {
  await open(page, "/");
  const trend = page.getByRole("region", { name: "Casos por mes" });
  await trend.getByRole("button", { name: "Ver tabla" }).click();
  await expect(trend.getByRole("table")).toContainText("Sin datos");
  await trend.getByRole("button", { name: "Ver gráfico" }).click();
  await expect(trend.getByRole("img")).toBeVisible();
});
