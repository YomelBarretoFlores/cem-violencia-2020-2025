import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const generated = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/generated/${name}.json`, import.meta.url), "utf8"));

// Latest complete year and its total, computed from the published artifacts (never typed here).
const manifest = generated("manifest") as { months_by_year: Record<string, number[]> };
const latest = Math.max(...Object.entries(manifest.months_by_year).filter(([, m]) => new Set(m).size === 12).map(([y]) => Number(y)));
const cube = generated("cube_base") as { dimensions: string[]; values: Record<string, (string | number)[]>; rows: number[][] };
const yearAt = cube.dimensions.indexOf("year");
const total = cube.rows.filter((r) => cube.values.year?.[r[yearAt] ?? -1] === latest).reduce((s, r) => s + (r.at(-1) ?? 0), 0);
const formattedTotal = total.toLocaleString("es-PE");

const CHAPTERS = [
  { id: "evolucion", link: "Capítulo 1: Evolución" },
  { id: "tipos", link: "Capítulo 2: Tipo de violencia y riesgo" },
  { id: "quienes", link: "Capítulo 3: Quiénes" },
  { id: "donde", link: "Capítulo 4: Dónde" },
  { id: "formas", link: "Capítulo 5: Formas de agresión" },
];

// client:visible islands hydrate once scrolled into view; wait for it before interacting.
async function reveal(page: Page, id: string) {
  const chapter = page.locator(`#capitulo-${id}`);
  await chapter.scrollIntoViewIfNeeded();
  await expect(page.locator("astro-island:has(#datos-titulo):not([ssr])")).toBeAttached();
  return chapter;
}

test("the cover h1 is visible in the first screen and is the only h1", async ({ page }) => {
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toBeVisible();
  const box = await h1.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && box.y + box.height <= viewport.height).toBe(true);
});

test("the lead sentence states the latest year total with the caveat beside it", async ({ page }) => {
  await page.goto("/");
  const cover = page.locator("section[aria-labelledby='portada']");
  await expect(cover).toContainText(`En ${latest} los CEM atendieron ${formattedTotal} casos de violencia contra las mujeres`);
  await expect(cover).toContainText("Son casos atendidos, no el total de la violencia que viven las mujeres.");
  await expect(cover.getByRole("list", { name: "Cifras principales" }).getByRole("listitem")).toHaveCount(4);
  await expect(cover.getByRole("link", { name: /Explora el panel/ })).toHaveAttribute("href", "/explorar");
});

test("has five chapters, each with a finding headline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "Lo que dicen los datos" })).toBeVisible();
  for (const [i, { id }] of CHAPTERS.entries()) {
    const chapter = page.locator(`#capitulo-${id}`);
    await expect(chapter).toContainText(`Capítulo ${i + 1} ·`);
    await expect(chapter.getByRole("heading", { level: 3 })).not.toBeEmpty();
  }
  await expect(page.locator("article[id^='capitulo-']")).toHaveCount(5);
});

test("the chapter index scrolls to each chapter", async ({ page }) => {
  await page.goto("/");
  const index = page.getByRole("navigation", { name: "Capítulos de Lo que dicen los datos" });
  for (const { id, link } of CHAPTERS) {
    await index.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(new RegExp(`#capitulo-${id}$`));
    await expect(page.locator(`#capitulo-${id}`)).toBeInViewport();
  }
});

test("chapter 1 lists the annotations A, B and C under the chart", async ({ page }) => {
  await page.goto("/");
  const chapter = await reveal(page, "evolucion");
  const items = chapter.getByRole("list", { name: "Anotaciones del gráfico" }).getByRole("listitem");
  await expect(items).toHaveCount(3);
  for (const [i, marker] of ["A", "B", "C"].entries()) await expect(items.nth(i)).toContainText(`${marker}:`);
  await expect(chapter.locator("[data-annotation]")).toHaveCount(3);
});

test("every chapter chart can be read as a table", async ({ page }) => {
  await page.goto("/");
  for (const { id } of CHAPTERS) {
    const chapter = await reveal(page, id);
    await chapter.getByRole("button", { name: "Ver tabla" }).click();
    await expect(chapter.getByRole("table")).toBeVisible();
    await chapter.getByRole("button", { name: "Ver gráfico" }).click();
    await expect(chapter.getByRole("table")).toHaveCount(0);
  }
});

test("has no detectable accessibility violations", async ({ page }) => {
  await page.goto("/");
  await reveal(page, "formas");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});

test("does not scroll sideways at 320px", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport is set by the test");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await reveal(page, "donde");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the explorer has its own page with the filters", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#explora")).toHaveCount(0);
  await page.getByRole("link", { name: /Explora el panel/ }).click();
  await expect(page).toHaveURL(/\/explorar$/);
  const explore = page.locator("main");
  await expect(explore.getByRole("heading", { level: 1, name: "Explora los datos" })).toBeVisible();
  await expect(explore.locator("astro-island:not([ssr])")).toBeAttached();
  // On small screens the filters may sit behind a "Filtros" button.
  const filters = explore.getByRole("region", { name: "Filtros" }).or(explore.getByRole("button", { name: /Filtros/ }));
  await expect(filters.first()).toBeVisible();
});
