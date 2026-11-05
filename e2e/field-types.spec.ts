import { expect, test, type Page } from "@playwright/test";
import { anyOf, LOCALE, prefix, rx, t } from "./i18n";
import { DATE_FORMAT_EXAMPLE, formatFieldDate } from "../src/lib/fieldFormat";
import { openTemplate } from "./fixtures";

test.use({ viewport: { width: 1500, height: 950 } });

async function fieldOfType(page: Page, label: string) {
  await page.getByRole("button", { name: t("header.draw") }).click();
  const box = (await page.locator("[data-field-overlay]").boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 320, box.y + 150);
  await page.mouse.up();
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await dialog.getByRole("button", { name: anyOf("common.add", "common.create", "common.ok", "common.ready") }).first().click();
  }
  await expect(page.locator("[data-fill-field-id]")).not.toHaveCount(0);

  const props = page.locator("aside").last();
  await props.getByRole("combobox").filter({ hasText: rx("fieldType.text") }).click();
  await page.getByRole("option", { name: label, exact: true }).click();
  return props;
}

async function startFilling(page: Page, { select = true } = {}) {
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();

  if (select) await page.locator("[data-fill-field-id]").first().click();
}

test("Applies the field date format", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.date"));

  const numeric = formatFieldDate(DATE_FORMAT_EXAMPLE, "DD.MM.YYYY", LOCALE);
  const written = formatFieldDate(DATE_FORMAT_EXAMPLE, "D MMMM YYYY", LOCALE);
  await props.getByRole("combobox").filter({ hasText: numeric }).click();
  await page.getByRole("option", { name: written }).click();

  await startFilling(page);
  const field = page.locator("[data-fill-field-id]").first();
  await field.locator("input").fill(numeric);

  await field.locator("input").blur();
  await expect(field.locator("input")).toHaveValue(written);

  await field.locator("input").click();
  await expect(field.locator("input")).toBeFocused();
  await expect(field.locator("input")).toHaveValue(written);

  await page.getByRole("button", { name: t("header.markup") }).click();
  await expect(page.locator("[data-fill-field-id]").first()).toContainText(written);
});

test("Preserves unparseable date text", async ({ page }) => {
  await openTemplate(page, 1);
  await fieldOfType(page, t("fieldType.date"));
  await startFilling(page);

  const input = page.locator("[data-fill-field-id]").first().locator("input");
  await input.fill("on demand");
  await input.blur();

  await expect(input).toHaveValue("on demand");
});

test("Renders the configured check mark", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.checkbox"));

  const ticked = props.getByLabel(t("properties.markOn"), { exact: true });
  const blank = props.getByLabel(t("properties.markOff"));

  await ticked.fill(t("common.yes"));
  await blank.fill(t("common.no"));

  await startFilling(page, { select: false });
  const field = page.locator("[data-fill-field-id]").first();
  await expect(field).toContainText(t("common.no"));
  await field.getByRole("button").click();
  await expect(field).toContainText(t("common.yes"));

  await page.getByRole("button", { name: t("header.markup") }).click();
  await expect(page.locator("[data-fill-field-id]").first()).toContainText(t("common.yes"));
});

test("Shows unchecked boxes in both modes", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.checkbox"));
  await props.getByLabel(t("properties.markOn"), { exact: true }).fill(t("common.yes"));
  await props.getByLabel(t("properties.markOff")).fill(t("common.no"));

  await startFilling(page, { select: false });
  await expect(page.locator("[data-fill-field-id]").first()).toContainText(t("common.no"));

  await page.getByRole("button", { name: t("header.markup") }).click();
  await expect(page.locator("[data-fill-field-id]").first()).toContainText(t("common.no"));
});

test("Uses the configured checkbox alignment", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.checkbox"));
  await props.getByLabel(t("properties.markOn"), { exact: true }).fill(t("common.yes"));
  await props.getByLabel(t("properties.markOff")).fill(t("common.no"));

  const field = page.locator("[data-fill-field-id]").first();
  const mark = field.getByText(t("common.no"));

  const box = (await field.boundingBox())!;
  const atLeft = (await mark.boundingBox())!;
  expect(atLeft.x - box.x).toBeLessThan(box.width / 4);

  await props.getByRole("button", { name: t("typography.alignRight") }).click();
  await expect
    .poll(async () => {
      const now = (await mark.boundingBox())!;
      return now.x + now.width > box.x + box.width * 0.75;
    })
    .toBe(true);
});

test("Adds list options", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.select"));

  await props.getByRole("button", { name: t("options.add") }).click();
  await props.getByRole("textbox", { name: t("options.item", { n: 3 }) }).fill("unsure");
  await props.getByRole("button", { name: t("options.add") }).click();
  await props.getByRole("textbox", { name: t("options.item", { n: 4 }) }).fill("partly");

  await props.getByRole("button", { name: t("options.add") }).click();

  await startFilling(page, { select: false });
  const options = page.locator("[data-fill-field-id] select option");

  await expect(options).toHaveCount(5);
  await expect(page.locator('[data-fill-field-id] select option:text-is("unsure")')).toHaveCount(1);
  await expect(page.locator('[data-fill-field-id] select option:text-is("partly")')).toHaveCount(1);
});

test("Removes a list option", async ({ page }) => {
  await openTemplate(page, 1);
  const props = await fieldOfType(page, t("fieldType.select"));
  await props.getByRole("button", { name: t("options.remove", { n: 1 }) }).click();

  await startFilling(page, { select: false });
  await expect(page.locator("[data-fill-field-id] select option")).toHaveCount(2);
  await expect(
    page.locator(`[data-fill-field-id] select option:text-is("${t("fieldDefaults.optionNo")}")`),
  ).toHaveCount(1);
});

test("switching into filling stays on the page being looked at", async ({ page }) => {
  await openTemplate(page, 2);
  const thumbs = page.locator(`aside button[aria-label^="${prefix("pageStrip.tile")}"]`);

  await fieldOfType(page, t("fieldType.text"));
  await thumbs.nth(1).click();
  await page.waitForTimeout(600);
  await fieldOfType(page, t("fieldType.text"));
  await thumbs.nth(0).click();
  await page.waitForTimeout(600);

  await startFilling(page);
  await page.locator("[data-fill-field-id] input").first().fill("Smith");
  await page.getByRole("button", { name: t("header.markup"), exact: true }).click();
  await page.waitForTimeout(400);

  await page.getByRole("button", { name: t("header.filling"), exact: true }).click();
  await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "page");
});

test("Hides tabs without host data", async ({ page }) => {

  await openTemplate(page);
  await fieldOfType(page, t("fieldType.text"));
  await startFilling(page);

  const props = page.locator("aside").last();
  await expect(props.getByRole("tablist")).toHaveCount(0);
  await expect(props.getByRole("spinbutton", { name: t("properties.size") })).toBeVisible();
});
