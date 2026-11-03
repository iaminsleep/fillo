import { expect, test } from "@playwright/test";
import { drawOneField, openTemplate } from "./fixtures";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

test("Preserves block height after font resizing", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.getByRole("combobox").filter({ hasText: t("fieldType.text") }).click();
  await page.getByRole("option", { name: t("fieldType.multiline") }).click();

  const height = page.getByRole("spinbutton", { name: t("properties.dimHeight") });
  const before = await height.inputValue();

  await page.getByRole("spinbutton", { name: t("properties.size") }).fill("20");

  await expect(height).toHaveValue(before);
});

test("Sets multiline spacing manually", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.getByRole("combobox").filter({ hasText: t("fieldType.text") }).click();
  await page.getByRole("option", { name: t("fieldType.multiline") }).click();

  const spacing = page.getByRole("spinbutton", { name: t("properties.lineHeight") });
  await expect(spacing).toBeVisible();
  await spacing.fill("26");

  const points = Number(
    await page.getByRole("spinbutton", { name: t("properties.size") }).inputValue(),
  );

  await page.getByRole("button", { name: t("header.filling") }).click();
  const textarea = page.locator("[data-fill-field-id] textarea").first();
  const ratio = await textarea.evaluate((el) => {
    const css = getComputedStyle(el);
    return Number.parseFloat(css.lineHeight) / Number.parseFloat(css.fontSize);
  });
  expect(ratio).toBeCloseTo(26 / points, 1);
});

test("Rounds line spacing on blur", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  await page.getByRole("combobox").filter({ hasText: t("fieldType.text") }).click();
  await page.getByRole("option", { name: t("fieldType.multiline") }).click();

  const spacing = page.getByRole("spinbutton", { name: t("properties.lineHeight") });
  await spacing.fill("13.271006011962896");
  await spacing.blur();

  await expect(spacing).toHaveValue("13.3");
});

test("Uses font size for single-line height", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);

  const height = page.getByRole("spinbutton", { name: t("properties.dimHeight") });
  const before = Number(await height.inputValue());

  await page.getByRole("spinbutton", { name: t("properties.size") }).fill("24");
  await expect
    .poll(async () => Number(await height.inputValue()))
    .toBeGreaterThan(before);
});

test("Shares font changes between modes", async ({ page }) => {

  await openTemplate(page, 1);
  await drawOneField(page);
  await page.getByRole("button", { name: t("header.filling") }).click();

  const face = (selector: string) =>
    page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);

  const box = page.locator("[data-fill-field-id]").first();
  await box.click();

  await box.locator("input").first().fill("Smith");
  const before = await face("[data-fill-field-id] input");

  const props = page.locator("aside").last();
  await props
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${t("font.category.handwriting")}$`) })
    .click();
  await page.getByRole("option", { name: t("font.category.regular") }).click();
  await props.getByRole("combobox").filter({ hasText: t("font.timesNewRoman") }).click();
  await page.getByRole("option", { name: t("font.arial") }).click();
  await page.keyboard.press("Escape");

  const filling = await face("[data-fill-field-id] input");
  expect(filling).not.toBe(before);

  const markup = page.getByRole("button", { name: t("header.markup") });
  await markup.click({ force: true });
  await expect(markup).toHaveAttribute("aria-pressed", "true");

  expect(await face("[data-fill-field-id] span span")).toBe(filling);
});

test("Preserves leading spaces in both modes", async ({ page }) => {
  await openTemplate(page, 1);
  await drawOneField(page);
  await page.getByRole("button", { name: t("header.filling") }).click();

  const input = page.locator("[data-fill-field-id] input").first();

  const textWidth = () =>
    page
      .locator("[data-fill-field-id] span span")
      .first()
      .evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect().width;
      });

  await input.fill("Application");
  await page.getByRole("button", { name: t("header.markup") }).click();
  const tight = await textWidth();

  await page.getByRole("button", { name: t("header.filling") }).click();
  await input.fill("   Application");
  await page.getByRole("button", { name: t("header.markup") }).click();

  expect(await textWidth()).toBeGreaterThan(tight + 4);
});

async function textBox(page: import("@playwright/test").Page) {
  return page.locator("[data-fill-field-id]").first().evaluate((el) => {
    const outer = el.getBoundingClientRect();
    const input = el.querySelector("input, textarea") as HTMLElement | null;
    const styled = [...el.querySelectorAll("span")].find(
      (one) => (one as HTMLElement).style.fontFamily,
    ) as HTMLElement | undefined;
    const text = (input ?? styled)!;
    const box = text.getBoundingClientRect();
    const css = getComputedStyle(text);
    return {

      inset: +(box.left + Number.parseFloat(css.paddingLeft) - outer.left).toFixed(2),
      top: +(box.top - outer.top).toFixed(2),
      height: +box.height.toFixed(2),
      lineHeight: css.lineHeight,
      fontSize: css.fontSize,
      display: css.display,
      scrolled: input ? input.scrollTop : 0,
    };
  });
}

for (const multiline of [false, true]) {
  test(`${multiline ? "a block" : "a line"} of text is drawn in the same place in both modes`, async ({
    page,
  }) => {

    await openTemplate(page, 1);
    await drawOneField(page);

    if (multiline) {
      await page.getByRole("combobox").filter({ hasText: t("fieldType.text") }).click();
      await page.getByRole("option", { name: t("fieldType.multiline") }).click();
    }

    await page.getByRole("button", { name: t("header.filling") }).click();
    const field = page.locator("[data-fill-field-id]").first();
    await field.click();
    await field.locator("input, textarea").first().fill("Smith");
    const filling = await textBox(page);

    await page.getByRole("button", { name: t("header.markup") }).click();
    const markup = await textBox(page);

    expect(filling.inset).toBeCloseTo(markup.inset, 1);
    if (multiline) {
      expect(filling.lineHeight).toBe(markup.lineHeight);
    } else {

      expect(markup.lineHeight).toBe("normal");
    }
    expect(filling.fontSize).toBe(markup.fontSize);

    expect(filling.display).toBe("block");

    expect(filling.scrolled).toBe(0);

    if (multiline) {

      expect(filling.top).toBe(markup.top);
      expect(filling.height).toBe(markup.height);
    }
  });
}
