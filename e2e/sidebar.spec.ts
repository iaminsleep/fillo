import { expect, test, type Page } from "@playwright/test";
import { prefix, t } from "./i18n";

const aside = (page: Page) => page.locator("aside");
const row = (page: Page, label: string) => aside(page).getByRole("button", { name: label, exact: true });

async function open(page: Page, params = "") {
  await page.goto(`/e2e/fixtures/editor.html?sidebar=1&mode=markup${params}`);
  await expect(page.getByTestId("editor-fixture")).toBeVisible();
}

test("suggestions take the pane over entirely", async ({ page }) => {
  await open(page, "&suggest=1");

  await expect(aside(page)).toContainText(prefix("sidebar.suggestions").trim());
  await expect(aside(page)).not.toContainText(prefix("sidebar.pageFields").trim());

  await expect(row(page, `notes ${t("fieldType.multiline")}`)).toHaveCount(0);
  await expect(aside(page).getByRole("button", { name: t("sidebar.acceptAll") })).toBeVisible();
});

test("Restores fields after dismissing suggestions", async ({ page }) => {
  await open(page, "&suggest=1");
  await aside(page).getByRole("button", { name: t("sidebar.dismissAll") }).click();

  await expect(aside(page)).toContainText(t("panels.fields"));
  await expect(row(page, `notes ${t("fieldType.multiline")}`)).toBeVisible();
});

test("accepting them all also gives the pane back", async ({ page }) => {
  await open(page, "&suggest=1");
  await aside(page).getByRole("button", { name: t("sidebar.acceptAll") }).click();

  await expect(aside(page)).toContainText(t("panels.fields"));
  await expect(aside(page)).not.toContainText(prefix("sidebar.suggestions").trim());
});

for (const suggestions of [false, true]) {
  test(`the splitter can reach the bottom with ${suggestions ? "suggestions" : "fields"}`, async ({ page }) => {
    await open(page, suggestions ? "&suggest=1" : "");
    const panel = aside(page);
    const splitter = panel.getByRole("separator", { name: t("sidebar.separator") });
    const title = suggestions ? prefix("sidebar.suggestions").trim() : t("panels.fields");
    await expect(panel).toContainText(title);
    await splitter.hover();
    const bounds = (await panel.boundingBox())!;
    const handle = (await splitter.boundingBox())!;
    const x = handle.x + handle.width / 2;
    await page.mouse.move(x, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, bounds.y + bounds.height - 1, { steps: 8 });
    await page.mouse.up();
    const bottomHandle = (await splitter.boundingBox())!;
    expect(Math.abs(bottomHandle.y + bottomHandle.height - bounds.y - bounds.height)).toBeLessThanOrEqual(1);
    await expect(panel).not.toContainText(title);

    await splitter.press("Home");
    await expect(panel).toContainText(title);
  });
}

test("deleting from the sidebar removes the field from the page", async ({ page }) => {
  await open(page);
  const before = await page.locator("[data-fill-field-id]").count();

  await aside(page).locator("li", { hasText: "before" }).first()
    .getByRole("button", { name: t("sidebar.deleteField") }).click();

  await expect(page.locator("[data-fill-field-id]")).toHaveCount(before - 1);
  await expect(page.locator('[data-fill-field-id="before"]')).toHaveCount(0);
});

test("duplicating from the sidebar adds one", async ({ page }) => {
  await open(page);
  const before = await page.locator("[data-fill-field-id]").count();

  await aside(page).locator("li", { hasText: "notes" }).first()
    .getByRole("button", { name: t("sidebar.duplicateField") }).click();

  await expect(page.locator("[data-fill-field-id]")).toHaveCount(before + 1);
});

const LONG = "The following safety measures were taken during the inspection";

test("Keeps row actions visible with long labels", async ({ page }) => {
  await open(page);
  const item = aside(page).locator("li", { hasText: LONG }).first();

  const panel = (await aside(page).boundingBox())!;
  const row = (await item.boundingBox())!;

  expect(row.width).toBeLessThanOrEqual(panel.width + 1);

  const del = (await item.getByRole("button", { name: t("sidebar.deleteField") }).boundingBox())!;
  expect(del.x + del.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
  await expect(item.getByRole("button", { name: t("sidebar.duplicateField") })).toBeVisible();
});

test("suggestions are described in words, not a score", async ({ page }) => {
  await open(page, "&suggest=1");
  const list = aside(page).locator("li");

  await expect(list.first()).not.toContainText("%");
  await expect(aside(page)).toContainText(t("sidebar.filterReview"));
  await expect(aside(page)).toContainText(t("confidence.sure"));
});
