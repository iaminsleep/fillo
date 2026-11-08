import { expect, test } from "@playwright/test";
import { t } from "./i18n";
import { drawOneField, openTemplate } from "./fixtures";

test.use({ viewport: { width: 1440, height: 900 } });

function watchRequests(page: import("@playwright/test").Page) {
  const offMachine: string[] = [];
  page.on("request", (req) => {
    const host = new URL(req.url()).hostname;
    if (!["localhost", "127.0.0.1", "::1", ""].includes(host)) offMachine.push(req.url());
  });
  return offMachine;
}

test("Edits forms without external requests", async ({ page }) => {
  const offMachine = watchRequests(page);
  await openTemplate(page, 2);
  await drawOneField(page);
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.waitForTimeout(1500);
  expect(offMachine).toEqual([]);
});

test("Serves fonts locally", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font" || r.url().includes("fonts")) fonts.push(r.url());
  });
  await page.goto("/dashboard");
  await page.waitForTimeout(1500);

  expect(fonts.length).toBeGreaterThan(0);
  for (const url of fonts) expect(new URL(url).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);

  const loaded = await page.evaluate(async () => {
    const sample = new Intl.DateTimeFormat("ru", { month: "long" }).format(new Date());
    const faces = await document.fonts.load('16px "Caveat"', sample);
    return faces.length > 0 && document.fonts.check('16px "Caveat"', sample);
  });
  expect(loaded).toBe(true);
});
