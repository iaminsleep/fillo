import { expect, test } from "@playwright/test";
import { LOCALE, startsWith, t } from "./i18n";
import { saveTemplateWithField } from "./fixtures";

const HOST = `/e2e/fixtures/host.html?locale=${LOCALE}`;

async function openForFilling(root: import("@playwright/test").Locator) {
  const templates = root.getByRole("link", { name: t("nav.templates") });
  const menu = root.getByRole("button", { name: t("nav.openMenu") });
  await expect(templates.or(menu).filter({ visible: true }).first()).toBeVisible();
  if (!(await templates.isVisible())) await menu.click();
  await templates.click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();
  await root.locator("[data-fill-field-id]").first().waitFor();
}

test("Hides markup with fill access", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&access=fill`);
  const root = page.locator("#fillo > [data-fillo-host]");
  await openForFilling(root);

  await expect(root.getByRole("button", { name: t("header.markup") })).toHaveCount(0);

  const mode = await page.evaluate(() => {
    const host = document.querySelector("[data-fillo-host]")!;

    return host.shadowRoot!.querySelectorAll("[data-fill-field-id]").length;
  });
  expect(mode).toBeGreaterThan(0);

  const field = root.locator("[data-fill-field-id]").first();
  await field.click();
  await field.locator("input, textarea").first().fill("Smith");
  await expect(field.locator("input, textarea").first()).toHaveValue("Smith");
});

test("Allows print styles with fill access", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&access=fill`);
  const root = page.locator("#fillo > [data-fillo-host]");
  await openForFilling(root);

  await root.locator("[data-fill-field-id]").first().click();
  const props = root.locator("aside").last();

  await expect(props.getByText(t("properties.fieldSection"))).toHaveCount(0);
  await expect(props.getByRole("button", { name: t("typography.underline") })).toHaveCount(0);

  await root
    .getByRole("button", { name: t("header.buildPdf") })
    .or(root.getByRole("button", { name: t("header.build"), exact: true }))
    .click();
  await expect(page.getByRole("dialog").getByText(t("printSetup.title"))).toBeVisible();
});

test("Prevents editing with read access", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&access=view`);
  const root = page.locator("#fillo > [data-fillo-host]");
  await openForFilling(root);

  const field = root.locator("[data-fill-field-id]").first();
  await field.click();
  const input = field.locator("input, textarea").first();
  await expect(input).toHaveJSProperty("readOnly", true);

  await expect(input).toBeVisible();
});

test("Hides workspace deletion with read access", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&access=view&screen=settings`);
  const root = page.locator("#fillo > [data-fillo-host]");

  await expect(root.getByRole("heading", { name: t("settings.title"), exact: true })).toBeVisible();
  await expect(root.getByRole("button", { name: t("settings.deleteAll.action") })).toHaveCount(0);
});

test("Adapts to the embed container width", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${HOST}&instances=2`);

  const first = page.locator('[data-editor="first"] [data-fillo-host]');
  await openForFilling(first);

  const width = (await first.boundingBox())!.width;
  expect(width).toBeLessThan(1280);

  await expect(first.locator("aside")).toHaveCount(0);
  await expect(first.getByRole("button", { name: t("sidebar.pages") })).toBeVisible();
});

test("two editors on one page keep to themselves", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&instances=2`);

  const first = page.locator('[data-editor="first"] [data-fillo-host]');
  const second = page.locator('[data-editor="second"] [data-fillo-host]');
  await expect(first).toBeAttached();
  await expect(second).toBeAttached();

  const separateTrees = await page.evaluate(() => {
    const [a, b] = Array.from(document.querySelectorAll("[data-fillo-host]"));
    return a.shadowRoot !== null && b.shadowRoot !== null && a.shadowRoot !== b.shadowRoot;
  });
  expect(separateTrees).toBe(true);

  await openForFilling(first);
  await openForFilling(second);

  const firstField = first.locator("[data-fill-field-id]").first();
  await firstField.locator("input, textarea").first().fill("First");

  await expect(
    second.locator("[data-fill-field-id]").first().locator("input, textarea").first(),
  ).toHaveValue("");
  await expect(firstField.locator("input, textarea").first()).toHaveValue("First");
});

test("Applies themes per editor", async ({ page }) => {
  await page.goto(`${HOST}&instances=2`);
  const grounds = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-fillo-host]")).map(
      (host) => getComputedStyle(host).backgroundColor,
    ),
  );

  expect(grounds[0]).not.toBe(grounds[1]);
});

test("Contains panels within the editor", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${HOST}&instances=2`);

  const host = page.locator('[data-editor="first"] [data-fillo-host]');
  await openForFilling(host);

  await host.getByRole("button", { name: t("sidebar.pages") }).click();

  const sheet = page.locator("[data-fillo-sheet]:not([data-fillo-sheet='overlay'])").first();
  await expect(sheet).toBeVisible();

  const inside = await sheet.boundingBox();
  const editor = await host.boundingBox();

  expect(inside!.x).toBeGreaterThanOrEqual(editor!.x - 1);
  expect(inside!.x + inside!.width).toBeLessThanOrEqual(editor!.x + editor!.width + 1);
  expect(inside!.y + inside!.height).toBeLessThanOrEqual(editor!.y + editor!.height + 1);
});
