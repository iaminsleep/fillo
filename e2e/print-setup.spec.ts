import { expect, test, type Page } from "@playwright/test";
import { buildPdf, drawOneField, openTemplate } from "./fixtures";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

async function filledField(page: Page) {
  await openTemplate(page, 1);
  await drawOneField(page);
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
  const box = page.locator("[data-fill-field-id]").first();
  await box.click();
  await box.locator("input, textarea").first().fill("Smith");
  return box;
}

const setup = (page: Page) => page.getByRole("dialog");

test("Done builds the document and closes the dialog", async ({ page }) => {
  await filledField(page);
  await buildPdf(page);

  await expect(setup(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: t("common.download") })).toBeVisible({
    timeout: 60_000,
  });
});

test("Keeps print settings out of the editor", async ({ page }) => {

  const box = await filledField(page);
  const input = box.locator("input, textarea").first();
  const before = {
    font: await input.evaluate((el) => getComputedStyle(el).fontFamily),
    color: await input.evaluate((el) => getComputedStyle(el).color),
  };

  await page.getByRole("button", { name: t("header.buildPdf") }).click();
  await setup(page).getByRole("combobox").first().click();
  await page.getByRole("option", { name: t("typography.chooseAnother") }).click();
  await setup(page).getByRole("radio", { name: t("ink.blue") }).click();
  await page.keyboard.press("Escape");

  await expect(input).toHaveCSS("font-family", before.font);
  await expect(input).toHaveCSS("color", before.color);

});

test("Applies print settings to the exported PDF", async ({ page }) => {

  await filledField(page);

  await page.getByRole("button", { name: t("header.buildPdf") }).click();
  await setup(page).getByRole("radio", { name: t("ink.blue") }).click();
  await setup(page).getByRole("combobox").last().click();
  await page.getByRole("option", { name: t("hand.slanted") }).click();
  await setup(page).getByRole("button", { name: t("common.ready") }).click();
  await expect(page.getByRole("link", { name: t("common.download") })).toBeVisible({
    timeout: 60_000,
  });
});

test("Keeps print settings open during preview", async ({ page }) => {
  await filledField(page);
  await page.getByRole("button", { name: t("header.buildPdf") }).click();

  const opened = page.waitForEvent("popup");
  await setup(page).getByRole("button", { name: t("header.preview") }).click();
  await opened;

  await expect(setup(page).getByText(t("printSetup.title"))).toBeVisible();
});

test("Fits print settings on narrow screens", async ({ page }) => {

  await filledField(page);
  await page.setViewportSize({ width: 1100, height: 900 });

  await page.getByRole("button", { name: t("header.build"), exact: true }).click();
  await expect(setup(page).getByText(t("printSetup.title"))).toBeVisible();
});
