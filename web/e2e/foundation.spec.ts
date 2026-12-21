import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("offers the helpline from every page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Línea 100" }).first()).toHaveAttribute("href", "tel:100");
});

for (const path of ["/", "/explorar"]) {
  test(`has no detectable accessibility violations on ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    // Wait for lazily loaded content (story charts or panel breakdowns) so axe sees all of it.
    await expect(page.locator("main")).toContainText("18 a 59 años");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
}

test("old links with filters on the home page open the panel with the same filters", async ({ page }) => {
  await page.goto("/?anio=2025&departamento=Cusco");
  await expect(page).toHaveURL(/\/explorar\?anio=2025&departamento=Cusco$/);
  await expect(page.getByRole("heading", { level: 1, name: "Explora los datos" })).toBeVisible();
});

test("does not scroll horizontally", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
