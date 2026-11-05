import { expect, test } from "@playwright/test";
import { buildPdf, drawOneField, openTemplate } from "./fixtures";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

test("Focuses a missing required field", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.getByRole("switch", { name: t("properties.required") }).click();
  await page.getByRole("button", { name: t("header.filling") }).click();

  await buildPdf(page);

  const toast = page.getByText(t("editor.fillRequired", { fields: "" }), { exact: false });
  await expect(toast).toBeVisible();

  await page.getByRole("button", { name: t("editor.showField") }).click();

  const field = page.locator("[data-fill-field-id]").first();
  await expect(field.locator("input, textarea")).toBeFocused();
});

test("Flags empty required fields", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.getByRole("switch", { name: t("properties.required") }).click();
  await page.getByRole("button", { name: t("header.filling") }).click();

  await expect(page.locator("li").getByText(t("sidebar.blankRequired"))).toBeVisible();

  await page.locator("[data-fill-field-id] input, [data-fill-field-id] textarea")
    .first()
    .fill("Smith");

  await expect(page.locator("li").getByText(t("sidebar.blankRequired"))).toHaveCount(0);
});
