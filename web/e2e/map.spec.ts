import { expect, test, type Page } from "@playwright/test";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url.replace(/^\/(?=\?|$)/, "/explorar"));
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

const kpi = (page: Page, label: string) =>
  page.getByRole("region", { name: "Indicadores" }).locator("dl").filter({ hasText: label });
// Scoped to the explorer card: the page may show other maps (data story).
const mapGroup = (page: Page) =>
  page.locator('[data-report="map"]').getByRole("group", { name: "Mapa del Perú por departamento" });
const department = (page: Page, name: string) => mapGroup(page).getByRole("button", { name: new RegExp(`^${name}:`) });

test("selecting a department on the map filters the dashboard and toggles off", async ({ page }) => {
  await open(page, "/");
  await expect(kpi(page, "Casos atendidos")).toContainText("141,808");
  await expect(department(page, "Ayacucho")).toHaveAttribute("aria-pressed", "false");

  await department(page, "Ayacucho").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/departamento=Ayacucho/);
  await expect(department(page, "Ayacucho")).toHaveAttribute("aria-pressed", "true");
  await expect(kpi(page, "Casos atendidos")).not.toContainText("141,808");
  const panel = page.getByRole("region", { name: "Ayacucho", exact: true });
  await expect(panel).toContainText("Ayacucho registra");
  await expect(panel).toContainText("veces la tasa nacional");

  await page.keyboard.press("Space");
  await expect(page).not.toHaveURL(/departamento/);
  await expect(kpi(page, "Casos atendidos")).toContainText("141,808");
});

test("the top 10 table names the compared years and months and selects a department", async ({ page }) => {
  await open(page, "/?anio=2021");
  await expect(page.getByRole("table", { name: "Tasa 2021 y variación frente a 2020 (ene–mar y jul–dic)" })).toBeVisible();
  await open(page, "/");
  const table = page.getByRole("table", { name: "Tasa 2025 y variación frente a 2024 (ene–dic)" });
  await expect(table.getByRole("row")).toHaveCount(11);
  await expect(table.getByRole("columnheader")).toHaveText(["Departamento", "Tasa", "Variación"]);
  await table.getByRole("button", { name: /Cusco/ }).click();
  await expect(page).toHaveURL(/departamento=Cusco/);
  await expect(department(page, "Cusco")).toHaveAttribute("aria-pressed", "true");
});

test("the ring around the smallest department is clickable", async ({ page }) => {
  await open(page, "/");
  await page.locator('[data-report="map"] [data-hit]').first().click();
  await expect(page).toHaveURL(/departamento=Callao/);
});

test("keyboard users reach the map departments with Tab", async ({ page }) => {
  await open(page, "/");
  const card = page.locator('[data-report="map"]');
  await card.getByRole("button", { name: "Ver tabla" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("role", "button");
  await expect(page.locator(":focus")).toHaveAttribute("aria-label", /casos por 100,000 mujeres \(tasa (alta|media|baja)\)$/);
  await expect(card.getByRole("status").filter({ hasText: "casos por 100,000 mujeres" })).toBeVisible();
});

test("the map can be read as a table and says which year it shows", async ({ page }) => {
  await open(page, "/?anio=todos");
  const card = page.locator('[data-report="map"]');
  await expect(card).toContainText("último año disponible");
  await card.getByRole("button", { name: "Ver tabla" }).click();
  await expect(card.getByRole("table")).toContainText("Ayacucho");
  await expect(card.getByRole("row")).toHaveCount(26);
});

test("the map does not overflow a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, "/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
