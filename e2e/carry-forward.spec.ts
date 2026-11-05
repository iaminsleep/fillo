import { expect, test, type Page } from "@playwright/test";
import { buildPdf, drawOneField, openTemplate } from "./fixtures";
import { pattern, t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

async function nameTheField(page: Page, label: string) {
  const input = page.getByRole("textbox", { name: t("newField.label") });
  await input.fill(label);
  await input.blur();
}

test("Previews, applies, and undoes values from another template", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);
  await nameTheField(page, "FML");

  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.locator("[data-fill-field-id] input").first().fill("Anna Carter");
  await buildPdf(page);
  await expect(page.getByText(t("editor.pdfReady"))).toBeVisible({ timeout: 60_000 });

  await openTemplate(page, 1);
  await drawOneField(page);
  await nameTheField(page, "First, middle, last");
  await page.getByRole("button", { name: t("header.filling") }).click();

  const offer = page.getByRole("button", { name: pattern("carryForward.fromOther") });
  await expect(offer).toBeVisible();

  await offer.click();
  await expect(page.getByText(t("carryForward.preview"))).toBeVisible();
  await expect(page.getByText("Anna Carter")).toBeVisible();
  await expect(page.locator("[data-fill-field-id] input").first()).toHaveValue("");

  await page.getByRole("menuitem", { name: t("carryForward.apply") }).click();
  await expect(page.locator("[data-fill-field-id] input").first()).toHaveValue("Anna Carter");

  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-fill-field-id] input").first()).toHaveValue("");
});

test("Skips unrelated field labels", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);
  await nameTheField(page, "Phone");
  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.locator("[data-fill-field-id] input").first().fill("+7 900 000-00-00");
  await buildPdf(page);
  await expect(page.getByText(t("editor.pdfReady"))).toBeVisible({ timeout: 60_000 });

  await openTemplate(page, 1);
  await drawOneField(page);
  await nameTheField(page, "Diagnosis");
  await page.getByRole("button", { name: t("header.filling") }).click();

  await expect(page.getByRole("button", { name: pattern("carryForward.fromOther") })).toHaveCount(0);
  await expect(page.getByRole("button", { name: pattern("carryForward.label") })).toHaveCount(0);
});
