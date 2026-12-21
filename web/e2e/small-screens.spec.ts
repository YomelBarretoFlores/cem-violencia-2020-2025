import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 } });

test("methodology tables become one card per row and keep clean accessible names", async ({ page }) => {
  await page.goto("/metodologia/modelos");
  const table = page.getByRole("table", { name: /^Métricas en la prueba/ });
  const cell = table.getByRole("cell").first();
  expect(await cell.evaluate((el) => getComputedStyle(el).display)).toBe("grid");
  expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(table.getByRole("row", { name: /^KNN / })).toHaveCount(1);
});

test("panel KPIs give the main figures the full width and chart toggles stay compact", async ({ page }) => {
  await page.goto("/explorar");
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
  const region = page.getByRole("region", { name: "Indicadores" });
  const tiles = region.locator(":scope > div");
  const [first, second] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()];
  expect(first?.width ?? 0).toBeGreaterThan(2 * (second?.width ?? 0) - 1);
  const toggle = page.locator('[data-report="trend"]').getByRole("button", { name: "Ver tabla" });
  expect((await toggle.boundingBox())?.width ?? 999).toBeLessThan(48);
});
