import { expect, test } from "@playwright/test";

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 780 } });

  test("the sections live behind a menu button that opens a panel", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Abrir menú" });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("navigation", { name: "Secciones" })).toHaveCount(0);

    await button.click();
    const menu = page.getByRole("dialog", { name: "Menú" });
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const nav = menu.getByRole("navigation", { name: "Secciones" });
    await expect(nav.getByRole("link")).toHaveText([/Inicio/, /Panel/, /Comparar/, /Metodología/]);
    await expect(nav.getByRole("link", { name: /Inicio/ })).toHaveAttribute("aria-current", "page");
    await expect(menu.getByRole("link", { name: /Línea 100/ })).toHaveAttribute("href", "tel:100");

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });

  test("a link in the menu opens its page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: /Panel/ }).click();
    await expect(page).toHaveURL(/\/explorar$/);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: /Panel/ })).toHaveAttribute("aria-current", "page");
  });

  test("the close button closes the menu", async ({ page }) => {
    await page.goto("/comparar");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.getByRole("button", { name: "Cerrar menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeHidden();
  });

  test("the header is a single compact row", async ({ page }) => {
    await page.goto("/");
    const header = await page.locator("#site-header").boundingBox();
    expect(header?.height ?? 999).toBeLessThanOrEqual(64);
  });
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the sections stay in the header and there is no menu button", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Abrir menú" })).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link")).toHaveCount(4);
  });
});
