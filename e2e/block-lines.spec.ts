import { expect, test, type Page } from "@playwright/test";
import { t } from "./i18n";

const NOTES = "notes";

const caret = (page: Page) =>
  page.getByLabel(NOTES).evaluate((el) => (el as HTMLTextAreaElement).selectionStart ?? 0);

const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");

async function putCaret(page: Page, index: number) {
  await page.getByLabel(NOTES).evaluate((el, at) => {
    (el as HTMLTextAreaElement).setSelectionRange(at, at);
  }, index);
}

async function textLength(page: Page) {
  return page.getByLabel(NOTES).evaluate((el) => (el as HTMLTextAreaElement).value.length);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/e2e/fixtures/editor.html");
  await expect(page.getByTestId("editor-fixture")).toBeVisible();
  await page.getByLabel(NOTES).click();
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
});

test("ArrowDown moves to the next line", async ({ page }) => {
  await putCaret(page, 0);

  const stops: number[] = [];
  for (let press = 0; press < 3; press += 1) {
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
    stops.push(await caret(page));
  }

  expect(stops).toEqual([...stops].sort((a, b) => a - b));
  expect(new Set(stops).size).toBe(stops.length);
  expect(await focused(page)).toBe(NOTES);
});

test("ArrowDown leaves the last line", async ({ page }) => {
  await putCaret(page, await textLength(page));

  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("selected-field")).toHaveText("after");
});

test("ArrowUp moves through lines and exits at the top", async ({ page }) => {
  await putCaret(page, await textLength(page));

  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);

  await putCaret(page, 0);
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("selected-field")).toHaveText("before");
});

test("Preserves the caret column between lines", async ({ page }) => {

  await putCaret(page, 0);
  await page.keyboard.press("ArrowDown");
  const fromTheMargin = await caret(page);

  await putCaret(page, 5);
  await page.keyboard.press("ArrowDown");
  const fromColumnFive = await caret(page);

  expect(fromTheMargin).toBeGreaterThan(0);
  expect(fromColumnFive).toBeGreaterThan(fromTheMargin);
});

test("Enter starts a new line inside a block", async ({ page }) => {

  await putCaret(page, await textLength(page));
  const before = await textLength(page);

  await page.keyboard.press("Enter");

  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
  expect(await textLength(page)).toBe(before + 1);
  expect(await focused(page)).toBe(NOTES);
});

test("Arrow keys reach lines inserted with Enter", async ({ page }) => {
  await putCaret(page, await textLength(page));
  await page.keyboard.press("Enter");
  const onNewLine = await caret(page);

  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
  expect(await caret(page)).toBeLessThan(onNewLine);
});

test("Ctrl+Enter leaves the block", async ({ page }) => {
  await putCaret(page, 0);
  const before = await textLength(page);

  await page.keyboard.press("Control+Enter");

  await expect(page.getByTestId("selected-field")).toHaveText("after");

  expect(await textLength(page)).toBe(before);
});

test("Enter leaves a single-line field", async ({ page }) => {
  await page.getByLabel("before").click();
  await expect(page.getByTestId("selected-field")).toHaveText("before");

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
});

test("ArrowDown leaves a single-line field", async ({ page }) => {
  await page.getByLabel("before").click();
  await expect(page.getByTestId("selected-field")).toHaveText("before");

  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
});

test("Navigator down moves through lines", async ({ page }) => {
  await putCaret(page, 0);

  const down = page.getByRole("button", { name: t("fill.nextField") });
  await down.click();
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);
  const afterOne = await caret(page);
  expect(afterOne).toBeGreaterThan(0);

  expect(await focused(page)).toBe(NOTES);

  await putCaret(page, await textLength(page));
  await down.click();
  await expect(page.getByTestId("selected-field")).toHaveText("after");
});

test("Navigator up moves through lines", async ({ page }) => {
  await putCaret(page, await textLength(page));

  const up = page.getByRole("button", { name: t("fill.previousField") });
  await up.click();
  await expect(page.getByTestId("selected-field")).toHaveText(NOTES);

  await putCaret(page, 0);
  await up.click();
  await expect(page.getByTestId("selected-field")).toHaveText("before");
});
