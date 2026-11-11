import { expect, test, type Locator, type Page } from "@playwright/test";
import { LOCALE, pattern, startsWith, t } from "./i18n";
import { saveTemplateWithField } from "./fixtures";

const HOST = `/e2e/fixtures/host.html?locale=${LOCALE}`;

test.use({ viewport: { width: 1440, height: 900 } });

async function openForFilling(root: Locator) {
  await root.getByRole("link", { name: t("nav.templates") }).click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();
  await root.locator("[data-fill-field-id]").first().waitFor();
}

async function openForMarkup(root: Locator) {
  await openForFilling(root);
  await root.getByRole("button", { name: t("header.markup") }).click();
  await root.locator("[data-field-overlay]").first().waitFor();
}

async function openCatalogue(root: Locator) {
  await root.locator("[data-fill-field-id]").first().click();
  await openHostTab(root);
}

async function bindThenFill(root: Locator, key: string) {
  await openForMarkup(root);
  await openCatalogue(root);
  await root.getByRole("button", { name: pattern("context.bind", { field: key }) }).click();
  await root.getByRole("button", { name: t("header.filling") }).click();
  await root.locator("[data-fill-field-id]").first().click();
}

async function openHostTab(root: Locator) {
  await root.getByRole("tab", { name: t("context.title") }).click();
}

const editor = (page: Page) => page.locator("#fillo > [data-fillo-host]");

test("Shows the schema before record selection", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await openForMarkup(root);
  await openCatalogue(root);

  await expect(root.getByText(t("context.title"))).toBeVisible();

  await expect(root.getByText("Full name", { exact: true }).first()).toBeVisible();
  await expect(root.getByText("James Carter")).toHaveCount(0);
});

test("Fills fields linked in markup mode", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");
  const value = root.locator("[data-fill-field-id]").first().locator("input, textarea").first();
  await expect(value).toHaveValue("James Carter");

  await page.reload();
  await openForFilling(root);
  await expect(
    root.locator("[data-fill-field-id]").first().locator("input, textarea").first(),
  ).toHaveValue("James Carter");
});

test("Stores record references without host values", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");
  const field = root.locator("[data-fill-field-id]").first();
  await expect(field.locator("input, textarea").first()).toHaveValue("James Carter");

  const drafts = await page.evaluate(async () => {
    const open = indexedDB.open("FilloWorkspaceDB");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const store = db.transaction("fillDrafts", "readonly").objectStore("fillDrafts");
    const all = await new Promise<unknown[]>((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as unknown[]);
      req.onerror = () => reject(req.error);
    });
    return JSON.stringify(all);
  });

  expect(drafts).not.toContain("James Carter");

  expect(drafts).toContain("student-1");
});

test("Refills linked fields when the record changes", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");
  const field = root.locator("[data-fill-field-id]").first();
  await expect(field.locator("input, textarea").first()).toHaveValue("James Carter");

  await page.locator("[data-host-student]").selectOption("student-2");
  await expect(field.locator("input, textarea").first()).toHaveValue("Maya Brooks");
  await expect(root.getByRole("dialog")).toHaveCount(0);
});

test("switching asks once about what was typed over", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");
  const field = root.locator("[data-fill-field-id]").first();
  const input = field.locator("input, textarea").first();
  await input.fill("J. Carter");

  await page.locator("[data-host-student]").selectOption("student-2");
  const dialog = root.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: t("context.switchKeep") }).click();
  await expect(input).toHaveValue("J. Carter");
});

test("Flags links to unavailable host fields", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);

  await bindThenFill(root, "Parent · Full name");

  await page.goto(`${HOST}&schema=short`);
  await openForFilling(root);
  await root.locator("[data-fill-field-id]").first().click();
  await expect(root.getByText(t("context.unknownKey"))).toBeVisible();
});

test("Inserts host values into the selected field", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");
  await openHostTab(root);

  const insert = root.getByRole("button", { name: pattern("context.insertInto", { field: "Full name" }) });
  await expect(insert).toHaveText(t("context.insertShort"));
});

test("filling offers no way to rewire the field", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Full name");

  await expect(root.getByText(pattern("context.boundTo", { field: "Full name" }))).toBeVisible();

  for (const tab of [false, true]) {
    if (tab) await openHostTab(root);
    await expect(root.getByRole("button", { name: t("context.unbindShort") })).toHaveCount(0);
    await expect(root.getByRole("button", { name: pattern("context.bind") })).toHaveCount(0);
  }
});

test("Requires a query for large record lists", async ({ page }) => {

  await saveTemplateWithField(page);
  await page.goto(`${HOST}&pick=search`);

  const root = editor(page);
  await openForFilling(root);
  await root.locator("[data-fill-field-id]").first().click();
  await openHostTab(root);

  await root.getByRole("combobox").first().click();
  await expect(root.getByText(t("context.typeToSearch"))).toBeVisible();
  await expect(root.getByRole("option")).toHaveCount(0);

  await root.getByPlaceholder(t("context.searchRecords")).fill("Ja");
  await expect(root.getByRole("option", { name: /Carter/ })).toBeVisible();
});

test("Updates links while preserving copied values", async ({ page }) => {

  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await openForFilling(root);
  await root.locator("[data-fill-field-id]").first().click();
  await openHostTab(root);
  await root.getByRole("button", { name: pattern("context.insertInto", { field: "Full name" }) }).click();

  const box = root.locator("[data-fill-field-id]").first().locator("input, textarea").first();
  await expect(box).toHaveValue("James Carter");

  await page.locator("[data-host-student]").selectOption("student-2");
  await expect(box).toHaveValue("James Carter");
  await expect(root.getByRole("dialog")).toHaveCount(0);
});

test("Suggests a checkbox for linked boolean data", async ({ page }) => {

  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await openForMarkup(root);
  await openCatalogue(root);
  await root.getByRole("button", { name: pattern("context.bind", { field: "Consent" }) }).click();

  await expect(root.getByText(t("context.typeMismatch"))).toBeVisible();

  await root.getByRole("tab", { name: t("properties.fieldSection") }).click();
  const type = root.getByRole("combobox").filter({ hasText: t("fieldType.text") });
  await expect(type).toBeVisible();

  await openHostTab(root);
  await root
    .getByRole("button", { name: pattern("context.typeMismatchFix", { type: t("fieldType.checkbox") }) })
    .click();

  await expect(root.getByText(t("context.typeMismatch"))).toHaveCount(0);
  await root.getByRole("tab", { name: t("properties.fieldSection") }).click();
  await expect(
    root.getByRole("combobox").filter({ hasText: t("fieldType.checkbox") }),
  ).toBeVisible();
});

test("Formats booleans as document text", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = editor(page);
  await bindThenFill(root, "Consent");

  const box = root.locator("[data-fill-field-id]").first().locator("input, textarea").first();
  await expect(box).toHaveValue(t("common.yes"));

  await page.locator("[data-host-student]").selectOption("student-2");
  await expect(box).toHaveValue(t("common.no"));
});
