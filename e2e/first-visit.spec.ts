import { expect, test } from "@playwright/test";
import { buildPdf } from "./fixtures";
import { t } from "./i18n";

test("Uses printed line spacing in the sample", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: t("dashboard.trySample") }).click();
  await expect(page.getByRole("button", { name: t("header.filling") })).toBeVisible({
    timeout: 60_000,
  });

  const block = page.locator('[data-fill-field-id="field_5"]');
  await expect(block.locator("textarea")).toBeVisible();
  const ratio = await block.evaluate((box) => {
    const input = box.querySelector("textarea") as HTMLTextAreaElement;
    const pitch = Number.parseFloat(getComputedStyle(input).lineHeight);
    return pitch / box.getBoundingClientRect().height;
  });
  expect(ratio).toBeCloseTo(26 / 96, 2);
});

test("Exports and finds the sample PDF", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("button", { name: t("dashboard.trySample") }).click();
  await expect(page.getByRole("button", { name: t("header.filling") })).toBeVisible({
    timeout: 60_000,
  });
  await page.locator("[data-fill-field-id]").first().locator("input, textarea").first()
    .fill("Smith");
  await buildPdf(page);
  await expect(page.getByRole("button", { name: t("header.building") })).toHaveCount(0, {
    timeout: 60_000,
  });

  await page.goto("/documents");
  const search = page.getByRole("textbox", { name: t("documents.searchLabel") });
  await expect(search).toBeVisible();

  await search.fill("sample");
  await expect(page.locator("tbody tr")).toHaveCount(1);

  await search.fill("no-such-result");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await expect(page.getByText(/no-such-result/)).toBeVisible();
});
