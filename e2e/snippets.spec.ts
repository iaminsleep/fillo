import { expect, test, type Page } from "@playwright/test";
import { anyOf, t } from "./i18n";
import { openTemplate } from "./fixtures";

test.use({ viewport: { width: 1500, height: 950 } });

async function twoFields(page: Page) {
  await openTemplate(page, 1, 12);
  await page.getByRole("button", { name: t("header.draw") }).click();
  const box = (await page.locator("[data-field-overlay]").boundingBox())!;
  for (const y of [90, 160]) {
    await page.mouse.move(box.x + 60, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + y + 22);
    await page.mouse.up();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible().catch(() => false)) {
      await dialog.getByRole("button", { name: anyOf("common.add", "common.create", "common.ok", "common.ready") }).first().click();
    }
  }
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
}

const boxes = (page: Page) => page.locator("[data-fill-field-id]");

const snippetsButton = (page: Page) =>
  page.locator("header").getByRole("button", { name: t("snippets.list") });

test("Reuses a snippet in another field", async ({ page }) => {

  await twoFields(page);

  const first = boxes(page).nth(0);
  await first.click();
  await first.locator("input, textarea").first().fill("Speech difficulties");
  await page.getByRole("button", { name: t("properties.saveAsSnippet") }).click();
  await expect(page.getByText(t("properties.savedAsSnippet"))).toBeVisible();

  const second = boxes(page).nth(1);
  await second.click();
  await snippetsButton(page).click();
  await page.getByRole("dialog").getByText("Speech difficulties").click();

  await expect(second.locator("input, textarea").first()).toHaveValue(
    "Speech difficulties",
  );
});

test("Hides snippets for non-text fields", async ({ page }) => {

  await twoFields(page);
  await boxes(page).nth(0).click();
  await expect(snippetsButton(page)).toBeVisible();

  await page.getByRole("button", { name: t("header.markup") }).click();
  await page.locator("[data-fill-field-id]").first().click();
  await page.locator("aside").last().getByRole("combobox").first().click();
  await page.getByRole("option", { name: t("fieldType.checkbox"), exact: true }).click();
  await page.getByRole("button", { name: t("header.filling") }).click();
  await boxes(page).nth(0).click();

  await expect(snippetsButton(page)).toHaveCount(0);
});

test("Removes a snippet", async ({ page }) => {
  await twoFields(page);
  const first = boxes(page).nth(0);
  await first.click();
  await first.locator("input, textarea").first().fill("to delete");
  await page.getByRole("button", { name: t("properties.saveAsSnippet") }).click();

  await snippetsButton(page).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: t("snippets.remove") }).click();

  await expect(dialog.getByText("to delete")).toHaveCount(0);
  await expect(dialog.getByText(t("snippets.none"))).toBeVisible();
});

test("Saves and reuses a date snippet", async ({ page }) => {

  await twoFields(page);
  await page.getByRole("button", { name: t("header.markup") }).click();
  await page.locator("[data-fill-field-id]").first().click();
  await page.locator("aside").last().getByRole("combobox").first().click();
  await page.getByRole("option", { name: t("fieldType.date"), exact: true }).click();
  await page.getByRole("button", { name: t("header.filling") }).click();

  const box = boxes(page).nth(0);
  await box.click();
  await box.locator("input").first().fill("2018-03-14");
  await page.getByRole("button", { name: t("properties.saveAsSnippet") }).click();

  await snippetsButton(page).click();
  await expect(page.getByRole("dialog").getByText("14.03.2018")).toBeVisible();
  await page.getByRole("dialog").getByText("14.03.2018").click();

  const stored = page.locator("aside").last().locator('input[type="date"]');
  await expect(stored).toHaveValue("2018-03-14");
  await expect(box.locator("input").first()).toHaveValue("14.03.2018");
});
