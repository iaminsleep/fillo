import { expect, test } from "@playwright/test";
import { t } from "./i18n";
import { openTemplate } from "./fixtures";

async function openSettings(page: import("@playwright/test").Page) {
  await page.goto("/dashboard");

  await page.getByRole("link", { name: t("nav.settings") }).click();
  await expect(page.getByRole("heading", { name: t("settings.title"), exact: true })).toBeVisible();
}

test("Returns to the dashboard from the logo", async ({ page }) => {
  await openSettings(page);

  const brand = page.getByRole("link", { name: "Fillo", exact: true });
  await brand.locator("svg").click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await openSettings(page);
  await brand.getByText("Fillo", { exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("asks for a word to be typed before it deletes everything", async ({ page }) => {
  await openSettings(page);
  await page.getByRole("button", { name: t("settings.deleteAll.action") }).click();

  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: t("settings.deleteAll.action") });

  await expect(confirm).toBeDisabled();

  await dialog.getByRole("textbox").fill(t("settings.deleteAll.confirmWord"));
  await expect(confirm).toBeEnabled();
});

test("and then the workspace really is empty", async ({ page }) => {
  await openTemplate(page, 1);
  await page.goto("/templates");
  await expect(page.getByRole("row")).not.toHaveCount(0);

  await page.goto("/settings");
  await page.getByRole("button", { name: t("settings.deleteAll.action") }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(t("settings.deleteAll.confirmWord"));
  await dialog.getByRole("button", { name: t("settings.deleteAll.action") }).click();

  await page.waitForURL("**/dashboard");

  await page.goto("/templates");

  await expect(page.getByRole("row")).toHaveCount(0);
});
