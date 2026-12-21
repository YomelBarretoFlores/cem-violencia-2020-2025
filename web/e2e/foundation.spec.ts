import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("offers the helpline from every page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Línea 100" }).first()).toHaveAttribute("href", "tel:100");
});

test("has no detectable accessibility violations", async ({ page }) => {
  await page.goto("/");
  // Wait for the lazily loaded breakdowns so axe sees the full panel.
  await expect(page.locator("#explora")).toContainText("18 a 59 años");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});

test("does not scroll horizontally", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
