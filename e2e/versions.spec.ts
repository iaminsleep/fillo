import { expect, test } from "@playwright/test";
import { drawOneField, openTemplate } from "./fixtures";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

type Page = import("@playwright/test").Page;

async function createVersion(page: Page, expected: number) {
  await page.getByRole("button", { name: t("editor.createVersion") }).first().click();
  const confirm = page.getByRole("dialog").getByRole("button", { name: t("editor.createVersion") });
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await expect(page.getByText(t("editor.versionCreated", { version: expected }))).toBeVisible();
}

async function openVersions(page: Page) {
  await page.getByRole("button", { name: t("header.versions") }).click();
  const history = page.getByTestId("version-history");
  await expect(history).toBeVisible();
  return history;
}

test("Opens the first template version", async ({ page }) => {

  await openTemplate(page, 1);

  const history = await openVersions(page);
  await expect(history.getByText("v1", { exact: true })).toBeVisible();

  await history.getByText("v1", { exact: true }).click();
  await expect(page.getByText(`${t("versions.viewing")} v1`)).toBeVisible();
  await expect(page.getByText(t("errors.versionNotFound"))).toHaveCount(0);
  await expect(page.getByText(t("versions.versionLoadFailed"))).toHaveCount(0);
});

test("Lists and opens a second version", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);
  await createVersion(page, 2);

  const history = await openVersions(page);
  await expect(history.getByText("v1", { exact: true })).toBeVisible();
  await expect(history.getByText("v2", { exact: true })).toBeVisible();

  await history.getByText("v1", { exact: true }).click();
  await expect(page.getByText(`${t("versions.viewing")} v1`)).toBeVisible();
  await expect(page.getByText(t("errors.versionNotFound"))).toHaveCount(0);
});
