import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { choose } from "./helpers";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

test("opens from the navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Comparar" }).click();
  await expect(page).toHaveURL(/\/comparar$/);
  await expect(page.getByRole("heading", { level: 1, name: "Comparar años y departamentos" })).toBeVisible();
});

test("compares the shared months of 2020 and 2021 and keeps them in the URL", async ({ page }) => {
  await open(page, "/comparar");
  await expect(page.getByText("Meses comparados: ene–mar y jul–dic")).toHaveCount(0);
  await expect(page.getByText("Meses comparados: ene–dic")).toBeVisible();

  await choose(page.getByLabel("Año A", { exact: true }), /^2020/);
  await choose(page.getByLabel("Año B", { exact: true }), /^2021/);
  await expect(page.getByText("Meses comparados: ene–mar y jul–dic")).toBeVisible();
  await expect(page.getByText("2020 no tiene registros de abr–jun")).toBeVisible();
  await expect(page).toHaveURL(/a=2020/);
  await expect(page).toHaveURL(/b=2021/);

  await page.reload();
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
  await expect(page.getByLabel("Año A", { exact: true })).toHaveAttribute("data-value", "2020");
  await expect(page.getByText("Meses comparados: ene–mar y jul–dic")).toBeVisible();
});

test("restores department, type and risk from the URL", async ({ page }) => {
  await open(page, "/comparar?departamento=Cusco&tipo=Sexual&riesgo=Severo&deps=Puno");
  await expect(page.getByLabel("Departamento", { exact: true })).toHaveAttribute("data-value", "Cusco");
  await expect(page.getByLabel("Tipo de violencia", { exact: true })).toHaveAttribute("data-value", "Sexual");
  await expect(page.getByLabel("Nivel de riesgo", { exact: true })).toHaveAttribute("data-value", "Severo");
  await expect(page.getByLabel("Departamento 1", { exact: true })).toHaveAttribute("data-value", "Puno");
});

test("compares three departments with the national line and no 2020", async ({ page }) => {
  await open(page, "/comparar");
  const chart = page.getByRole("region", { name: "Tasa anual por departamento" });
  const legend = chart.getByRole("list", { name: "Leyenda" });
  for (const name of ["Ayacucho", "Lima", "Cusco", "Nacional"]) await expect(legend).toContainText(name);
  await expect(chart.locator("path[data-series]")).toHaveCount(4);
  await expect(chart.getByText("2020", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/2020 queda fuera/)).toBeVisible();

  await chart.getByRole("button", { name: "Ver tabla" }).click();
  const table = chart.getByRole("table");
  await expect(table).toContainText("2021");
  await expect(table).not.toContainText("2020");
});

test("shows the published interval only without filters", async ({ page }) => {
  await open(page, "/comparar");
  const rates = page.getByRole("region", { name: "Tasas en 2025" });
  await expect(rates).toContainText(/intervalo del 95 %:/);
  await choose(page.getByLabel("Tipo de violencia", { exact: true }), "Sexual");
  await expect(rates).not.toContainText(/intervalo del 95 %:/);
  await expect(rates).toContainText("solo se publica sin filtros");
});

test("every chart can be read as a table", async ({ page }) => {
  await open(page, "/comparar");
  for (const name of ["Casos por mes", "Casos por tipo de violencia", "Tasa anual por departamento", "Tasas en 2025"]) {
    const card = page.getByRole("region", { name, exact: true });
    await card.getByRole("button", { name: "Ver tabla" }).click();
    await expect(card.getByRole("table")).toBeVisible();
    await card.getByRole("button", { name: "Ver gráfico" }).click();
    await expect(card.getByRole("table")).toHaveCount(0);
  }
});

test("has no detectable accessibility violations", async ({ page }) => {
  await open(page, "/comparar?a=2020&b=2021");
  await expect(page.getByText("Meses comparados: ene–mar y jul–dic")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});

test("does not scroll horizontally", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, "/comparar?a=2020&b=2021");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
