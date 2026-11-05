import { expect, test } from "@playwright/test";
import { t } from "./i18n";
import { drawOneField, openTemplate } from "./fixtures";

async function templateWithField(page: import("@playwright/test").Page) {
  await openTemplate(page, 2);
  await drawOneField(page);
  await page.keyboard.press("Control+s");
  await expect(page.getByText(t("fill.draftSaved")).first()).toBeVisible();
  return page.url().split("/editor/")[1].split("?")[0];
}

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Restores editor mode from the URL", async ({ page }) => {
    await templateWithField(page);
    await page.getByRole("button", { name: t("header.filling") }).click();
    await expect(page).toHaveURL(new RegExp("mode=fill"));

    await page.reload();
    await expect(page.getByRole("button", { name: t("header.markup") })).toBeVisible();
  });

  test("leaving filling takes the mode out of the address again", async ({ page }) => {
    const id = await templateWithField(page);
    await page.goto(`/editor/${id}?mode=fill`);
    await page.getByRole("button", { name: t("header.markup") }).click();
    await expect(page).not.toHaveURL(new RegExp("mode=fill"));
  });
});

test.describe("on a narrow screen", () => {

  test.use({ viewport: { width: 820, height: 900 } });

  test("Fills fields on the canvas", async ({ page }) => {

    await page.setViewportSize({ width: 1440, height: 900 });
    const id = await templateWithField(page);
    await page.setViewportSize({ width: 820, height: 900 });
    await page.goto(`/editor/${id}`);

    await expect(page.locator("canvas").first()).toBeVisible();
    await expect(page.locator("[data-fill-field-id]").first()).toBeVisible();

    await page.locator("[data-fill-field-id]").first().click();
    const control = page
      .locator("input[id^='field-value-'], textarea[id^='field-value-']")
      .first();
    const box = await control.boundingBox();
    expect(box, "the active field needs a control of its own").not.toBeNull();
    expect(box!.height).toBeGreaterThan(28);

    await control.fill("Smith");
    await expect(control).toHaveValue("Smith");

    await expect(page.getByRole("button", { name: t("dictation.button") })).toBeVisible();
  });

});
