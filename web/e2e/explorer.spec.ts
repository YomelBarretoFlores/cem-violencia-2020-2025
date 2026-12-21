import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

const PHONE = { width: 390, height: 844 };
const kpi = (page: Page, label: string) =>
  page.getByRole("region", { name: "Indicadores" }).locator("dl").filter({ hasText: label });
const filtersButton = (page: Page) => page.getByRole("button", { name: /^Filtros/ });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Filtros" });
const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// The viewport is set by each test, so one project is enough.
test.skip(({ isMobile }) => isMobile, "viewport is set by the test");

test.describe("filters on a phone", () => {
  test.use({ viewport: PHONE });

  test("the drawer opens and closes with the keyboard and returns focus", async ({ page }) => {
    await open(page, "/");
    await filtersButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
    await expect(dialog(page).getByRole("combobox", { name: "¿Qué año?" })).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

    // Tab never leaves the dialog.
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(filtersButton(page)).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  });

  test("applying a filter updates the URL, the chips and the KPIs", async ({ page }) => {
    await open(page, "/");
    await expect(filtersButton(page)).toHaveAccessibleName("Filtros");
    await expect(kpi(page, "Casos atendidos")).toContainText("141,808");

    await filtersButton(page).click();
    await dialog(page).getByRole("combobox", { name: "¿Dónde?" }).selectOption("Cusco");
    // Nothing changes until "Aplicar".
    await expect(page).not.toHaveURL(/departamento/);
    await dialog(page).getByRole("button", { name: "Aplicar" }).click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(/departamento=Cusco/);
    await expect(kpi(page, "Casos atendidos")).toContainText("9,190");
    await expect(filtersButton(page)).toHaveAccessibleName("Filtros, 1 activo");
    await expect(page.getByRole("list", { name: "Filtros activos" })).toContainText("Cusco");
    await expect(filtersButton(page)).toBeFocused();

    await page.getByRole("button", { name: "Quitar Cusco" }).click();
    await expect(page).not.toHaveURL(/departamento/);
  });

  test("Restablecer in the drawer goes back to the default", async ({ page }) => {
    await open(page, "/?departamento=Cusco&tipo=Sexual");
    await filtersButton(page).click();
    await dialog(page).getByRole("button", { name: "Restablecer" }).click();
    await dialog(page).getByRole("button", { name: "Aplicar" }).click();
    await expect(page).not.toHaveURL(/departamento|tipo/);
    await expect(kpi(page, "Casos atendidos")).toContainText("141,808");
  });

  test("the first KPI is reached within 300px of the top of the explorer", async ({ page }, info) => {
    await open(page, "/");
    const section = page.locator("#explora");
    const hasSection = (await section.count()) > 0;
    if (!hasSection) info.annotations.push({ type: "note", description: "#explora not found; measured from the dashboard root" });
    const root = hasSection ? section : page.locator("astro-island").first();
    const top = (await root.boundingBox())?.y ?? NaN;
    const first = (await kpi(page, "Casos atendidos").boundingBox())?.y ?? NaN;
    expect(first - top).toBeLessThan(300);
  });

  test("no horizontal overflow at 320px, drawer included", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, "/?departamento=Cusco");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await filtersButton(page).click();
    await expect(dialog(page)).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("has no accessibility violations with the drawer open", async ({ page }) => {
    await open(page, "/");
    await filtersButton(page).click();
    await expect(dialog(page)).toBeVisible();
    const { violations } = await axe(page);
    expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
});

test.describe("explorer panel", () => {
  test("desktop shows the four numbered questions and no drawer button", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/");
    await expect(filtersButton(page)).toBeHidden();
    for (const question of ["¿Qué año?", "¿Dónde?", "¿Qué tipo de violencia?", "¿Qué nivel de riesgo?"])
      await expect(page.getByRole("combobox", { name: question })).toBeVisible();
    await page.getByRole("combobox", { name: "¿Qué nivel de riesgo?" }).selectOption("Severo");
    await expect(page).toHaveURL(/riesgo=Severo/);
    await expect(page.getByRole("list", { name: "Filtros activos" })).toContainText("Riesgo severo");
  });

  test('"Ver todas" expands a list and "Ver menos" folds it', async ({ page }) => {
    await open(page, "/");
    // The card title is a generated finding, so the card is found by it.
    const card = page.getByRole("region", { name: /^La forma más registrada/ });
    const forms = card.getByRole("list", { name: "Formas de agresión más frecuentes" });
    const toggle = card.getByRole("button", { name: /^Ver todas \(\d+\)$/ });
    await expect(forms.getByRole("listitem")).toHaveCount(5);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(card.getByRole("button", { name: "Ver menos" })).toHaveAttribute("aria-expanded", "true");
    await expect(forms.getByRole("listitem")).toHaveCount(10);
  });

  test("chart cards carry a kicker and a generated finding", async ({ page }) => {
    await open(page, "/");
    const age = page.getByRole("region", { name: /18 a 59 años/ });
    await expect(age).toContainText("Grupo de edad");
    await expect(age.getByRole("heading")).toContainText(/de cada 10 casos|la mitad|el \d+%/);
  });

  test("downloads live in a quiet row at the end and still work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/?departamento=Cusco");
    const downloads = page.getByRole("region", { name: "Descargas" });
    const lists = (await page.locator('[data-report="map"]').boundingBox())?.y ?? Infinity;
    expect((await downloads.boundingBox())?.y ?? 0).toBeGreaterThan(lists);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      downloads.getByRole("button", { name: "Descargar datos (CSV)" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^cem-violencia-cusco-2025\.csv$/);
  });

  test("defines the indicators in plain words", async ({ page }) => {
    await open(page, "/");
    const summary = page.getByText("¿Qué significa cada indicador?");
    await summary.click();
    await expect(page.getByText("no miden cuántas mujeres viven violencia").first()).toBeVisible();
  });

  test("has no accessibility violations on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/");
    await expect(page.getByRole("region", { name: /18 a 59 años/ })).toBeVisible();
    const { violations } = await axe(page);
    expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
});
