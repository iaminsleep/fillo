import { expect, test, type Page } from "@playwright/test";
import { startsWith, t } from "./i18n";
import { drawOneField, openTemplate } from "./fixtures";

test.use({ viewport: { width: 1440, height: 900 } });

const rows = (page: Page) => page.locator("tbody tr");
const bubble = (page: Page) => page.getByTestId("template-preview");

async function templateInList(page: Page, pageCount = 3) {
  await openTemplate(page, pageCount);
  await page.goto("/templates");
  await expect(rows(page)).toHaveCount(1);
}

test("Shows template details on hover", async ({ page }) => {
  await templateInList(page);
  await expect(bubble(page)).toHaveCount(0);
  const row = rows(page).first();
  await row.hover();
  await expect(bubble(page)).toBeVisible();

  const detailsBox = (await bubble(page).boundingBox())!;
  const rowBox = (await row.boundingBox())!;
  expect(detailsBox.y).toBeGreaterThanOrEqual(rowBox.y + rowBox.height - 1);

  await expect(bubble(page)).toContainText("blank.pdf");
  await expect(bubble(page)).toContainText(t("templatesList.version"));
  await expect(bubble(page)).toContainText("v1");
  await expect(bubble(page)).toContainText(t("templatesList.pagesLabel"));
  await expect(bubble(page)).toContainText("3");
  await expect(bubble(page)).toContainText(t("templatesList.changed"));

  await page.mouse.move(5, 5);
  await expect(bubble(page)).toHaveCount(0);
});

test("Previews the first PDF page", async ({ page }) => {
  await templateInList(page);
  await rows(page).first().hover();

  await expect
    .poll(() =>
      bubble(page)
        .locator("canvas")
        .evaluate((el) => {
          const canvas = el as HTMLCanvasElement;
          return `${canvas.width}x${canvas.height}`;
        }),
    )
    .not.toBe("300x150");

  const portrait = await bubble(page)
    .locator("canvas")
    .evaluate((el) => {
      const canvas = el as HTMLCanvasElement;
      return canvas.height > canvas.width;
    });
  expect(portrait).toBe(true);
});

test.describe("in a short window", () => {

  test.use({ viewport: { width: 1440, height: 420 } });

  test("Opens details above a row near the viewport edge", async ({ page }) => {

    await openTemplate(page, 3);
    await openTemplate(page, 2);
    await page.goto("/templates");
    await expect(rows(page)).toHaveCount(2);
    await rows(page).nth(1).hover();

    const box = (await bubble(page).boundingBox())!;
    const row = (await rows(page).nth(1).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(row.y + 1);

    expect(box.y).toBeGreaterThanOrEqual(0);
  });
});

test("Counts marked fields", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.keyboard.press("Control+s");
  await expect(page.getByText(t("fill.draftSaved")).first()).toBeVisible();

  await page.goto("/templates");
  await rows(page).first().hover();
  await expect(bubble(page)).toContainText(t("templatesList.fieldsCount", { count: 1 }));
});

test("Deletes a template and its associated data", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);
  await page.goto("/templates");

  const actions = rows(page).first().getByRole("button", {
    name: startsWith("templates.rowActions", { name: "" }),
  });
  async function openDeleteDialog() {
    await actions.click();
    await page.getByRole("menuitem", { name: t("common.delete") }).click();
  }

  const dialog = page.getByRole("dialog");
  await openDeleteDialog();
  await expect(dialog).toContainText(t("templates.confirmDeleteBody", { name: "blank.pdf" }));
  await dialog.getByRole("button", { name: t("common.cancel") }).click();
  await expect(rows(page)).toHaveCount(1);

  await openDeleteDialog();
  await dialog.getByRole("button", { name: t("templates.confirmDeleteAction") }).click();

  await expect(rows(page)).toHaveCount(0);

  const leftovers = await page.evaluate(async () => {
    const names = await indexedDB.databases();
    const target = names.find((d) => d.name?.startsWith("FilloWorkspace"));
    if (!target?.name) return { documents: -1, templates: -1 };
    return new Promise<{ documents: number; templates: number }>((resolve) => {
      const open = indexedDB.open(target.name!);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(["documents", "templates"], "readonly");
        const docs = tx.objectStore("documents").count();
        const tpls = tx.objectStore("templates").count();
        tx.oncomplete = () => {
          resolve({ documents: docs.result, templates: tpls.result });
          db.close();
        };
      };
    });
  });
  expect(leftovers).toEqual({ documents: 0, templates: 0 });
});
