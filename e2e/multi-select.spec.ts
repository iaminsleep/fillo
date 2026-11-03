import { expect, test, type Page } from "@playwright/test";
import { openTemplate } from "./fixtures";
import { anyOf, t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

async function draw(page: Page, x: number, y: number): Promise<void> {
  await page.getByRole("button", { name: t("header.draw") }).click();
  const box = (await page.locator("[data-field-overlay]").boundingBox())!;
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.down();
  await page.mouse.move(box.x + x + 180, box.y + y + 24);
  await page.mouse.up();
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await dialog
      .getByRole("button", { name: anyOf("common.add", "common.create", "common.ok", "common.ready") })
      .first()
      .click();
  }
}

const boxes = (page: Page) => page.locator("[data-fill-field-id]");
const chosen = (page: Page) => page.locator("[data-fill-field-id][data-selected]");

async function twoFields(page: Page): Promise<void> {
  await openTemplate(page, 1);
  await draw(page, 60, 90);
  await draw(page, 60, 200);
  await expect(boxes(page)).toHaveCount(2);
}

test("ctrl and a click add a field to the selection", async ({ page }) => {
  await twoFields(page);
  await expect(chosen(page)).toHaveCount(1);

  await boxes(page).first().click({ modifiers: ["Control"] });
  await expect(chosen(page)).toHaveCount(2);

  await boxes(page).first().click({ modifiers: ["Control"] });
  await expect(chosen(page)).toHaveCount(1);
});

test("Replaces the selection on a plain click", async ({ page }) => {
  await twoFields(page);
  await boxes(page).first().click({ modifiers: ["Control"] });
  await expect(chosen(page)).toHaveCount(2);

  await boxes(page).first().click();
  await expect(chosen(page)).toHaveCount(1);
});

test("Edits selected fields together", async ({ page }) => {
  await twoFields(page);
  await boxes(page).first().click({ modifiers: ["Control"] });

  const panel = page.locator("aside").last();
  await expect(panel.getByText(t("properties.several", { count: 2 }))).toBeVisible();

  const face = (n: number) =>
    boxes(page).nth(n).locator("span span").first().evaluate((el) => getComputedStyle(el).fontFamily);

  await panel
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${t("font.category.handwriting")}$`) })
    .click();
  await page.getByRole("option", { name: t("font.category.regular") }).click();
  await panel.getByRole("combobox").filter({ hasText: t("font.timesNewRoman") }).click();
  await page.getByRole("option", { name: t("font.arial") }).click();

  await expect
    .poll(async () => [await face(0), await face(1)])
    .toEqual([expect.stringContaining("Arial"), expect.stringContaining("Arial")]);
});

test("Clears controls with mixed values", async ({ page }) => {
  await twoFields(page);

  const panel = page.locator("aside").last();
  await panel.getByRole("spinbutton", { name: t("properties.size") }).fill("20");

  await boxes(page).first().click({ modifiers: ["Control"] });
  await expect(panel.getByRole("spinbutton", { name: t("properties.size") })).toHaveValue("");
});

test("ctrl and D copy every field that is selected", async ({ page }) => {
  await twoFields(page);
  await boxes(page).first().click({ modifiers: ["Control"] });
  await expect(chosen(page)).toHaveCount(2);

  await page.keyboard.press("Control+d");

  await expect(boxes(page)).toHaveCount(4);

  await expect(chosen(page)).toHaveCount(2);
});

test("ctrl and A take every field on the page", async ({ page }) => {
  await twoFields(page);
  await page.keyboard.press("Control+a");
  await expect(chosen(page)).toHaveCount(2);
});

test("dragging one of them moves all of them, and keeps the gap", async ({ page }) => {
  await twoFields(page);
  await boxes(page).first().click({ modifiers: ["Control"] });

  const at = async (n: number) =>
    boxes(page)
      .nth(n)
      .evaluate((el) => ({
        x: Number.parseFloat((el as HTMLElement).style.left),
        y: Number.parseFloat((el as HTMLElement).style.top),
      }));

  const before = [await at(0), await at(1)];
  const gap = before[1].y - before[0].y;

  const box = (await boxes(page).first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40);
  await page.mouse.up();

  const after = [await at(0), await at(1)];
  expect(after[0].x).toBeGreaterThan(before[0].x);

  expect(after[1].x).toBeGreaterThan(before[1].x);

  expect(after[1].y - after[0].y).toBeCloseTo(gap, 1);
});

test("one undo gives back a change made to the whole selection", async ({ page }) => {
  await twoFields(page);
  await boxes(page).first().click({ modifiers: ["Control"] });

  const panel = page.locator("aside").last();
  await panel.getByRole("switch", { name: t("properties.required") }).click();

  await page.keyboard.press("Control+z");
  await expect(panel.getByRole("switch", { name: t("properties.required") })).not.toBeChecked();
});

test("Del takes a field off the blank and Backspace does not", async ({ page }) => {

  await openTemplate(page);
  await draw(page, 80, 100);
  await page.locator("[data-fill-field-id]").first().click();

  await page.keyboard.press("Backspace");
  await expect(page.locator("[data-fill-field-id]")).toHaveCount(1);

  await page.keyboard.press("Delete");
  await expect(page.locator("[data-fill-field-id]")).toHaveCount(0);
});
