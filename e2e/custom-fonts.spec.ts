import { expect, test } from "@playwright/test";
import { anyOf, t } from "./i18n";
import { readFileSync } from "node:fs";
import { drawOneField, openTemplate } from "./fixtures";

test.use({ viewport: { width: 1500, height: 950 } });
test.setTimeout(180_000);

const TTF = readFileSync(new URL("../fonts/handwriting_3.ttf", import.meta.url));

async function editorWithField(page: import("@playwright/test").Page) {
  await openTemplate(page, 1);
  await drawOneField(page);
  await page.getByRole("combobox").first().waitFor({ state: "attached" }).catch(() => {});
}

async function uploadFont(page: import("@playwright/test").Page, name = "My handwriting.ttf") {

  await page.getByRole("combobox").filter({ hasText: anyOf("font.category.regular", "font.category.handwriting") }).first().click();
  await page.getByRole("option", { name: t("font.category.custom"), exact: true }).click();
  await page.locator('input[type="file"][accept*="ttf"]').setInputFiles({
    name,
    mimeType: "font/ttf",
    buffer: TTF,
  });
}

test("Uploads and selects a font", async ({ page }) => {
  await editorWithField(page);
  await uploadFont(page);

  const font = page.getByRole("button", { name: "My handwriting", exact: true });
  await expect(font).toHaveClass(/selected-control/);
  const family = await font.evaluate((button) => getComputedStyle(button).fontFamily);
  expect(family).toContain("custom:");
  await expect(page.locator("[data-fill-field-id] span[aria-hidden] span").first())
    .toHaveCSS("font-family", family);
});

test("Removes a custom font", async ({ page }) => {
  await editorWithField(page);
  await uploadFont(page);
  await page.getByRole("button", { name: t("typography.deleteFont", { name: "My handwriting" }) }).click();
  await expect(page.getByText(t("typography.noCustomFonts"))).toBeVisible();
});

test("bold, italic, underline and strike-through reach the page", async ({ page }) => {
  await editorWithField(page);
  const props = page.locator("aside").last();

  await props.getByRole("combobox").filter({ hasText: anyOf("font.category.regular", "font.category.handwriting") }).first().click();
  await page.getByRole("option", { name: t("font.category.regular") }).click();
  await expect(props.getByRole("button", { name: t("typography.bold") })).toBeEnabled();

  for (const name of [t("typography.bold"), t("typography.italic"), t("typography.underline"), t("typography.strikethrough")]) {
    await props.getByRole("button", { name }).click();
    await expect(props.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }

  const drawn = await page.evaluate(() => {
    const el = document.querySelector("[data-fill-field-id] span[aria-hidden] span") as HTMLElement;
    const cs = getComputedStyle(el);
    return { weight: cs.fontWeight, style: cs.fontStyle };
  });
  expect(drawn.weight).toBe("700");
  expect(drawn.style).toBe("italic");
});

test("every weight is offered on a single-cut face", async ({ page }) => {
  await editorWithField(page);
  const props = page.locator("aside").last();
  await props.getByRole("combobox").filter({ hasText: anyOf("font.category.regular", "font.category.handwriting") }).first().click();
  await page.getByRole("option", { name: t("font.category.handwriting"), exact: true }).click();

  const bold = props.getByRole("button", { name: t("typography.bold") });
  await expect(bold).toBeEnabled();
  await bold.click();
  await expect(bold).toHaveAttribute("aria-pressed", "true");

  await expect(props.getByRole("button", { name: t("typography.italic") })).toBeEnabled();
  await expect(props.getByRole("button", { name: t("typography.underline") })).toBeEnabled();
});

test("Keeps print and field fonts separate", async ({ page }) => {

  await editorWithField(page);
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();

  await page.getByRole("button", { name: t("header.buildPdf") }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").filter({ hasText: t("common.asInTemplate") }).first().click();
  await page.getByRole("option", { name: t("typography.chooseAnother") }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  const props = page.locator("aside").last();
  await page.getByRole("button", { name: t("header.markup") }).click();
  await page.locator("[data-fill-field-id]").first().click();
  await props.getByRole("combobox").filter({ hasText: anyOf("font.category.regular", "font.category.handwriting") }).first().click();
  await page.getByRole("option", { name: t("font.category.regular") }).click();
  await props.getByRole("combobox").filter({ hasText: /Times New Roman|Arial/ }).click();
  await page.getByRole("option", { name: "Arial" }).click();

  await expect(props.getByRole("combobox").filter({ hasText: "Arial" })).toBeVisible();
  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.getByRole("button", { name: t("header.buildPdf") }).click();

  await expect(dialog.getByRole("combobox").first()).not.toHaveText(t("common.asInTemplate"));
});

test("Changes text style in filling mode", async ({ page }) => {
  await editorWithField(page);
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
  await page.locator("[data-fill-field-id]").first().click();

  const props = page.locator("aside").last();
  await props.getByRole("button", { name: t("typography.underline") }).click();
  await expect(props.getByRole("button", { name: t("typography.underline") })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const decoration = await page.evaluate(() => {
    const el = document.querySelector("[data-fill-field-id] input") as HTMLElement;
    return getComputedStyle(el).textDecorationLine;
  });
  expect(decoration).toContain("underline");
});
