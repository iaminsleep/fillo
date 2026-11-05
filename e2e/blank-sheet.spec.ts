import { expect, test } from "@playwright/test";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

test("Starts a blank document without uploading", async ({ page }) => {
  await page.goto("/dashboard");


  await page.getByRole("button", { name: t("newTemplate.blank") }).first().click();

  await expect(page.getByRole("button", { name: t("header.markup") })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator("canvas").first()).toBeVisible();

  await expect(page.locator("[data-fill-field-id]")).toHaveCount(0);
});
