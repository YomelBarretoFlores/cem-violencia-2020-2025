import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { sections } from "./helpers";
import { readFileSync } from "node:fs";

const generated = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/generated/${name}.json`, import.meta.url), "utf8"));

const PAGES = [
  { slug: "datos", h1: "Carga y revisión de los datos" },
  { slug: "preparacion", h1: "Cómo preparamos la base" },
  { slug: "estadistica", h1: "Pruebas estadísticas y sus supuestos" },
  { slug: "modelos", h1: "Comparación de KNN con los demás modelos" },
  { slug: "limitaciones", h1: "Limitaciones" },
] as const;

test("the header opens the methodology and marks it as current", async ({ page }) => {
  await page.goto("/");
  await (await sections(page)).getByRole("link", { name: "Metodología" }).click();
  await expect(page).toHaveURL(/\/metodologia\/datos$/);
  await expect((await sections(page)).getByRole("link", { name: "Metodología" })).toHaveAttribute("aria-current", "page");
  await page.goto("/metodologia/modelos");
  await expect((await sections(page)).getByRole("link", { name: "Metodología" })).toHaveAttribute("aria-current", "page");
});

test("the footer links to the methodology", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: /Metodología/ }).click();
  await expect(page).toHaveURL(/\/metodologia\/datos$/);
});

test("the side navigation reaches every page and marks the current one", async ({ page }) => {
  await page.goto("/metodologia/datos");
  const side = page.getByRole("navigation", { name: "Páginas de metodología" });
  await expect(side.getByRole("link")).toHaveCount(PAGES.length);
  for (const { slug, h1 } of PAGES) {
    await side.locator(`a[href="/metodologia/${slug}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/metodologia/${slug}$`));
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
    await expect(side.locator(`a[href="/metodologia/${slug}"]`)).toHaveAttribute("aria-current", "page");
  }
});

test("shows figures that match the pipeline artifacts", async ({ page }) => {
  const quality = generated("methodology_quality");
  const models = generated("methodology_models");
  const stats = generated("methodology_stats");
  const fmt = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 });

  await page.goto("/metodologia/datos");
  await expect(page.getByText(`${fmt.format(quality.rows)} filas`).first()).toBeVisible();
  await expect(page.getByText(`${fmt.format(quality.duplicates.rows)} filas en ${fmt.format(quality.duplicates.groups)} grupos`)).toBeVisible();

  await page.goto("/metodologia/modelos");
  const macro = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const row = page.getByRole("table", { name: /^Métricas en la prueba/ }).getByRole("row", { name: /^KNN / });
  await expect(row).toContainText(macro.format(models.test.knn.macro_f1));

  await page.goto("/metodologia/estadistica");
  const top = [...stats.chi_square].sort((a: { cramers_v: number }, b: { cramers_v: number }) => b.cramers_v - a.cramers_v)[0];
  await expect(page.getByText(`V = ${macro.format(top.cramers_v)}`).first()).toBeVisible();
});

for (const { slug } of PAGES) {
  test(`/metodologia/${slug} has no accessibility violations`, async ({ page }) => {
    await page.goto(`/metodologia/${slug}`);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });

  test(`/metodologia/${slug} does not scroll horizontally`, async ({ page }) => {
    await page.goto(`/metodologia/${slug}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
