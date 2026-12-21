import { mkdirSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

// Astro drops the ssr attribute once the island has hydrated.
const open = async (page: Page, url: string) => {
  await page.goto(url.replace(/^\/(?=\?|$)/, "/explorar"));
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
};

test("the PDF library is not requested until the report is asked for", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await open(page, "/?departamento=Cusco");
  await expect(page.getByRole("button", { name: "Descargar reporte (PDF)" })).toBeEnabled();
  expect(requests.filter((url) => url.includes("jspdf"))).toEqual([]);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar reporte (PDF)" }).click();
  await download;
  expect(requests.some((url) => url.includes("jspdf"))).toBe(true);
});

test("downloads a PDF named after the selection", async ({ page }, info) => {
  await open(page, "/?departamento=Cusco");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar reporte (PDF)" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^cem-violencia-.*cusco.*\.pdf$/);
  const outDir = process.env.REPORT_E2E_DIR;
  if (outDir) mkdirSync(outDir, { recursive: true });
  const path = outDir ? join(outDir, `${info.project.name}-${download.suggestedFilename()}`) : await download.path();
  if (outDir) await download.saveAs(path);
  expect((await stat(path)).size).toBeGreaterThan(20_000);
  expect((await readFile(path)).subarray(0, 4).toString("latin1")).toBe("%PDF");
  await expect(page.getByRole("status").filter({ hasText: "Reporte descargado" })).toBeVisible();
});

test("downloads the CSV of the selection with Spanish headers", async ({ page }) => {
  await open(page, "/?departamento=Cusco");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar datos (CSV)" }).click();
  const download = await downloadPromise;
  const text = (await readFile(await download.path(), "utf8")).replace(/^\uFEFF/, "");
  const [header, ...rows] = text.split("\r\n");
  expect(header).toBe("Año,Mes,Departamento,Tipo de violencia,Nivel de riesgo,Casos");
  // Cross-checked against data/processed/clean.parquet.
  expect(rows.reduce((sum, row) => sum + Number(row.split(",").at(-1)), 0)).toBe(9190);
});
