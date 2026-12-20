import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("shows the period summary from the validated artifacts", async ({ page }) => {
  const summary = page.getByRole("region", { name: "Resumen del periodo" });
  await expect(summary).toContainText("ene 2020 – dic 2025");
  await expect(summary).toContainText("798,329");
});

test("offers the helpline from every page", async ({ page }) => {
  await expect(page.getByRole("link", { name: "Línea 100" }).first()).toHaveAttribute("href", "tel:100");
});

test("has no detectable accessibility violations", async ({ page }) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test("does not scroll horizontally", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
