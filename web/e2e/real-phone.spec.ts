import { devices, expect, test } from "@playwright/test";

// A real phone viewport (isMobile) widens the layout viewport when anything sticks out,
// which a plain narrow desktop window does not show; scrollWidth alone can miss it.
test.use({ ...devices["Pixel 7"] });

const width = devices["Pixel 7"].viewport.width;
const PAGES = ["/", "/explorar", "/comparar", "/metodologia/datos", "/metodologia/estadistica", "/metodologia/modelos"];

for (const path of PAGES) {
  test(`${path} keeps the phone width`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    expect(await page.evaluate(() => innerWidth)).toBe(width);
  });
}

test("opening and closing the menu leaves the page at the phone width and scrolled to the left", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  for (const close of ["button", "escape"] as const) {
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();
    if (close === "button") await page.getByRole("button", { name: "Cerrar menú" }).click();
    else await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeHidden();
    expect(await page.evaluate(() => ({ w: innerWidth, x: scrollX }))).toEqual({ w: width, x: 0 });
  }
});
