import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, url: string) => {
  await page.goto(url.replace(/^\/(?=\?|$)/, "/explorar"));
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

const TOLERANCE = 0.5;

for (const width of [1440, 1920]) {
  test(`map shapes stay inside the map svg and its card at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport is set by the test");
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 1080 });
    await open(page, "/");
    const map = page.getByRole("group", { name: "Mapa del Perú por departamento" });
    await expect(map.locator("path").first()).toBeVisible();

    const svg = await map.boundingBox();
    const card = await page.locator('[data-report="map"] > section').first().boundingBox();
    expect(svg).not.toBeNull();
    expect(card).not.toBeNull();
    if (!svg || !card) return;
    expect(svg.x).toBeGreaterThanOrEqual(card.x - TOLERANCE);
    expect(svg.x + svg.width).toBeLessThanOrEqual(card.x + card.width + TOLERANCE);
    expect(svg.y + svg.height).toBeLessThanOrEqual(card.y + card.height + TOLERANCE);

    const outside: string[] = [];
    for (const path of await map.locator("path").all()) {
      const box = await path.boundingBox();
      if (!box) continue;
      const inside =
        box.x >= svg.x - TOLERANCE &&
        box.y >= svg.y - TOLERANCE &&
        box.x + box.width <= svg.x + svg.width + TOLERANCE &&
        box.y + box.height <= svg.y + svg.height + TOLERANCE;
      if (!inside) outside.push((await path.getAttribute("aria-label")) ?? "?");
    }
    expect(outside).toEqual([]);
  });
}

test("KPI numbers never wrap at 360px", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport is set by the test");
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, "/");
  const numbers = page.getByRole("region", { name: "Indicadores" }).locator("[data-display]");
  expect(await numbers.count()).toBeGreaterThanOrEqual(3);
  for (const el of await numbers.all()) {
    const { height, lineHeight, overflow } = await el.evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        height: node.getBoundingClientRect().height,
        lineHeight: parseFloat(style.lineHeight),
        overflow: node.scrollWidth - node.clientWidth,
      };
    });
    expect(height).toBeLessThanOrEqual(lineHeight * 1.2);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("serif is used for big numbers and the page does not scroll sideways at 320px", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport is set by the test");
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "/");
  const family = await page
    .locator("[data-display]")
    .first()
    .evaluate((node) => getComputedStyle(node).fontFamily);
  expect(family).toContain("Source Serif 4");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the panel filters stick right below the header, not under it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Filters are sticky from lg only");
  await page.goto("/explorar");
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(300);
  const header = await page.locator("#site-header").boundingBox();
  const filters = await page.getByRole("region", { name: "Filtros" }).boundingBox();
  expect(filters?.y ?? 0).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0) - 1);
  expect(filters?.y ?? Infinity).toBeLessThan((header?.height ?? 0) + 24);
});
