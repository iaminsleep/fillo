import { expect, test } from "@playwright/test";
import { t } from "./i18n";

test.beforeEach(async ({ page }) => {
  await page.goto("/e2e/fixtures/editor.html?design=1");
  await expect(page.getByTestId("editor-fixture")).toBeVisible();
});

test("Shows one set of suggestion actions", async ({ page }) => {
  for (const id of ["cand_3", "cand_2", "cand_7"]) {
    await page.locator(`[data-candidate-id="${id}"]`).hover();
    await expect(page.getByTestId("candidate-actions")).toHaveCount(1);
  }
});

test("Shows actions for the hovered suggestion", async ({ page }) => {
  await page.locator('[data-candidate-id="cand_7"]').hover();
  await expect(page.getByTestId("candidate-actions")).toContainText("field_7");

  await page.locator('[data-candidate-id="cand_2"]').hover();
  await expect(page.getByTestId("candidate-actions")).toContainText("field_2");
});

test("Fits suggestion actions on a narrow field", async ({ page }) => {

  const blank = page.locator('[data-candidate-id="cand_3"]');
  await blank.hover();

  const bar = page.getByTestId("candidate-actions");
  const box = await bar.boundingBox();
  expect(box, "the bar should be laid out").not.toBeNull();
  expect(box!.width).toBeGreaterThan(150);

  await expect.poll(async () => (await bar.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  await expect(bar.getByRole("button", { name: t("candidates.accept") })).toBeVisible();
});

test("accepting a suggestion turns it into a field", async ({ page }) => {
  const before = await page.locator("[data-candidate-id]").count();
  await page.locator('[data-candidate-id="cand_2"]').hover();
  await page.getByTestId("candidate-actions").getByRole("button", { name: t("candidates.accept") }).click();

  await expect(page.locator("[data-candidate-id]")).toHaveCount(before - 1);
  await expect(page.locator('[data-candidate-id="cand_2"]')).toHaveCount(0);
});

test("dismissing a suggestion removes it", async ({ page }) => {
  const before = await page.locator("[data-candidate-id]").count();
  await page.locator('[data-candidate-id="cand_7"]').hover();
  await page.getByTestId("candidate-actions").getByRole("button", { name: t("candidates.dismiss") }).click();

  await expect(page.locator("[data-candidate-id]")).toHaveCount(before - 1);
  await expect(page.locator('[data-candidate-id="cand_7"]')).toHaveCount(0);

  await page.mouse.move(5, 5);
  await expect(page.getByTestId("candidate-actions")).toHaveCount(0);
});
