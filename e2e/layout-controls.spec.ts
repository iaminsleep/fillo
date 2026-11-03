import { expect, test, type Page } from "@playwright/test";
import { t } from "./i18n";

const FIELDS = "[data-fill-field-id]";

async function toLayoutMode(page: Page, scale?: number) {
  await page.goto(`/e2e/fixtures/editor.html?mode=markup${scale ? `&scale=${scale}` : ""}`);
  await expect(page.getByTestId("editor-fixture")).toBeVisible();
}

test.beforeEach(async ({ page }) => toLayoutMode(page));

const bar = (page: Page) => page.getByTestId("field-actions");

test("Keeps action controls readable at low zoom", async ({ page }) => {
  await toLayoutMode(page, 0.15);
  await page.locator('[data-fill-field-id="before"]').hover();
  const box = (await bar(page).boundingBox())!;

  expect(box.height).toBeGreaterThan(20);
});

test("Aligns the pointer with an edge field", async ({ page }) => {

  const field = page.locator('[data-fill-field-id="corner"]');
  await field.hover();

  const barBox = (await bar(page).boundingBox())!;
  const box = (await field.boundingBox())!;

  expect(Math.abs(barBox.x + barBox.width / 2 - (box.x + box.width / 2))).toBeGreaterThan(20);

  const tail = (await page.getByTestId("bubble-tail").boundingBox())!;
  const tip = tail.x + tail.width / 2;
  expect(tip).toBeGreaterThan(box.x);
  expect(tip).toBeLessThan(box.x + box.width);
});

test("Keeps the action bar clear of the field", async ({ page }) => {
  const field = page.locator('[data-fill-field-id="notes"]');
  await field.hover();

  const box = (await field.boundingBox())!;
  const barBox = (await bar(page).boundingBox())!;
  const overlaps = barBox.y < box.y + box.height && barBox.y + barBox.height > box.y;
  expect(overlaps).toBe(false);
});

test("duplicating adds a field", async ({ page }) => {
  const before = await page.locator(FIELDS).count();
  await page.locator('[data-fill-field-id="before"]').hover();
  await bar(page).getByRole("button", { name: t("overlay.copy") }).click();
  await expect(page.locator(FIELDS)).toHaveCount(before + 1);
});

test("deleting removes it", async ({ page }) => {
  const before = await page.locator(FIELDS).count();
  await page.locator('[data-fill-field-id="after"]').hover();
  await bar(page).getByRole("button", { name: t("common.delete") }).click();
  await expect(page.locator(FIELDS)).toHaveCount(before - 1);
  await expect(page.locator('[data-fill-field-id="after"]')).toHaveCount(0);
});

test("using the bar does not deselect the field it belongs to", async ({ page }) => {

  await page.locator('[data-fill-field-id="before"]').click();
  await expect(page.getByTestId("selected-field")).toHaveText("before");

  await page.locator('[data-fill-field-id="before"]').hover();

  await bar(page).locator("span").first().hover();
  await page.mouse.down();
  await page.mouse.up();

  await expect(page.getByTestId("selected-field")).toHaveText("before");
});

test("Uses the field font in empty previews", async ({ page }) => {
  const placeholder = await page.evaluate(() => {
    const el = document.querySelector('[data-fill-field-id="before"] span span')!;
    return getComputedStyle(el).fontFamily;
  });
  const written = await page.evaluate(() => {
    const el = document.querySelector('[data-fill-field-id="notes"] span')!;
    return getComputedStyle(el).fontFamily;
  });

  expect(placeholder).toBe(written);
  expect(placeholder).not.toMatch(/system-ui|sans-serif$/);
});

test("Keeps actions visible for the selected field", async ({ page }) => {
  await page.locator('[data-fill-field-id="before"]').click();
  await expect(page.getByTestId("selected-field")).toHaveText("before");

  await page.locator('[data-fill-field-id="notes"]').hover();
  await expect(bar(page)).toHaveAttribute("data-field-actions-for", "notes");

  await page.mouse.move(5, 5);
  await expect(bar(page)).toHaveAttribute("data-field-actions-for", "before");
});

test("Hides placeholders below readable size", async ({ page }) => {
  const placeholders = await page.evaluate(() => {
    const out: Record<string, string | null> = {};
    document.querySelectorAll("[data-fill-field-id]").forEach((el) => {
      const id = (el as HTMLElement).dataset.fillFieldId!;
      const span = el.querySelector("span[aria-hidden] span");
      out[id] = span ? span.textContent : null;
    });
    return out;
  });

  expect(placeholders.before).toBe("before");

  expect(placeholders.corner).toBeNull();

  expect(placeholders.hh).toBeNull();
});
