import { expect, test, type Page } from "@playwright/test";
import { anyOf, rx, startsWith, t } from "./i18n";
import { buildPdf, openTemplate } from "./fixtures";

test.use({ viewport: { width: 1500, height: 950 } });

async function signatureField(page: Page) {
  await page.getByRole("button", { name: t("header.draw") }).click();
  const overlay = page.locator("[data-field-overlay]");
  const box = (await overlay.boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 160);
  await page.mouse.up();
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await dialog.getByRole("button", { name: anyOf("common.add", "common.create", "common.ok", "common.ready") }).first().click();
  }
  await expect(page.locator("[data-fill-field-id]")).not.toHaveCount(0);

  const props = page.locator("aside").last();
  await props.getByRole("combobox").filter({ hasText: rx("fieldType.text") }).click();
  await page.getByRole("option", { name: t("fieldType.signature") }).click();
}

async function startFilling(page: Page) {
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.locator("[data-fill-field-id]").first().click();
}

async function drawSignature(page: Page) {
  const pad = page.getByLabel(t("signature.pad"));
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(
      box.x + 40 + i * 14,
      box.y + box.height / 2 + Math.sin(i) * 22,
    );
  }
  await page.mouse.up();
}

test("Saves and reuses a drawn signature", async ({ page }) => {
  await openTemplate(page, 1);
  await signatureField(page);
  await startFilling(page);

  const props = page.locator("aside").last();
  await expect(props.getByText(t("signature.none"))).toBeVisible();

  await props.getByRole("button", { name: t("signature.draw") }).click();
  await drawSignature(page);
  await page.getByRole("button", { name: t("signature.save") }).click();

  await expect(page.getByRole("button", { name: startsWith("signature.pick", { name: "" }) })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await expect(page.locator("[data-fill-field-id] img")).toBeVisible();

  await page.getByRole("button", { name: t("header.markup") }).click();
  await expect(page.locator("[data-fill-field-id] img")).toBeVisible();
  await expect(page.locator("[data-fill-field-id]").first()).not.toContainText("sig_");

  await openTemplate(page, 1);
  await signatureField(page);
  await startFilling(page);
  await expect(page.locator("aside").last().getByRole("button", { name: startsWith("signature.pick", { name: "" }) })).toBeVisible();
});

test("Aligns the signature within its field", async ({ page }) => {
  await openTemplate(page, 1);
  await signatureField(page);
  await startFilling(page);

  const props = page.locator("aside").last();
  await props.getByRole("button", { name: t("signature.draw") }).click();
  await drawSignature(page);
  await page.getByRole("button", { name: t("signature.save") }).click();

  const field = page.locator("[data-fill-field-id]").first();
  const image = field.locator("img");
  await expect(image).toBeVisible();

  const box = (await field.boundingBox())!;
  const atLeft = (await image.boundingBox())!;
  expect(atLeft.x - box.x).toBeLessThan(box.width / 4);

  await page.getByRole("button", { name: t("header.markup") }).click();
  await page.locator("[data-fill-field-id]").first().click();
  await page.locator("aside").last().getByRole("button", { name: t("typography.alignRight") }).click();

  await expect
    .poll(async () => {
      const now = (await image.boundingBox())!;
      return now.x + now.width > box.x + box.width * 0.75;
    })
    .toBe(true);
});

test("Prevents saving an empty signature", async ({ page }) => {
  await openTemplate(page, 1);
  await signatureField(page);
  await startFilling(page);
  await page.locator("aside").last().getByRole("button", { name: t("signature.draw") }).click();

  await expect(page.getByRole("button", { name: t("signature.save") })).toBeDisabled();
});

test("Exports a signed PDF", async ({ page }) => {
  await openTemplate(page, 1);
  await signatureField(page);
  await startFilling(page);

  const props = page.locator("aside").last();
  await props.getByRole("button", { name: t("signature.draw") }).click();
  await drawSignature(page);
  await page.getByRole("button", { name: t("signature.save") }).click();
  await expect(page.locator("[data-fill-field-id] img")).toBeVisible();

  await buildPdf(page);

  await expect(page.getByRole("link", { name: t("common.download") })).toBeVisible({ timeout: 60_000 });
});
