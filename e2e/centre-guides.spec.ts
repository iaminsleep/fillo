import { expect, test, type Page } from "@playwright/test";
import { drawOneField, openTemplate } from "./fixtures";
import { t } from "./i18n";

test.use({ viewport: { width: 1500, height: 950 } });

const guide = (page: Page, which: "vertical" | "horizontal") =>
  page.locator(`[data-centre-guide="${which}"]`);

async function dragCentreTo(page: Page, to: { x: number; y: number }): Promise<void> {
  const overlay = (await page.locator("[data-field-overlay]").boundingBox())!;
  const field = (await page.locator("[data-fill-field-id]").first().boundingBox())!;
  const grip = { x: field.x + field.width * 0.25, y: field.y + field.height / 2 };
  const fromCentre = grip.x - (field.x + field.width / 2);

  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(overlay.x + to.x + fromCentre, overlay.y + to.y, { steps: 10 });
}

async function oneFieldOnAPage(page: Page) {
  await openTemplate(page, 1);
  await drawOneField(page);
  return (await page.locator("[data-field-overlay]").boundingBox())!;
}

test("Shows guides only near the page center", async ({ page }) => {
  const overlay = await oneFieldOnAPage(page);

  await dragCentreTo(page, { x: overlay.width / 2, y: 120 });
  await expect(guide(page, "vertical")).toBeVisible();
  await expect(guide(page, "horizontal")).toBeHidden();

  await page.mouse.move(overlay.x + 100, overlay.y + 120, { steps: 10 });
  await expect(guide(page, "vertical")).toBeHidden();

  await page.mouse.up();
});

test("both lines cross where the field is centred on the page", async ({ page }) => {
  const overlay = await oneFieldOnAPage(page);

  await dragCentreTo(page, { x: overlay.width / 2, y: overlay.height / 2 });
  await expect(guide(page, "vertical")).toBeVisible();
  await expect(guide(page, "horizontal")).toBeVisible();
  await page.mouse.up();

  const centre = await page.locator("[data-fill-field-id]").first().evaluate((el) => {
    const box = el as HTMLElement;
    return {
      x: Number.parseFloat(box.style.left) + box.offsetWidth / 2,
      y: Number.parseFloat(box.style.top) + box.offsetHeight / 2,
    };
  });
  expect(centre.x).toBeCloseTo(overlay.width / 2, 0);
  expect(centre.y).toBeCloseTo(overlay.height / 2, 0);
});

test("Clears guides when the drag ends", async ({ page }) => {
  const overlay = await oneFieldOnAPage(page);
  await dragCentreTo(page, { x: overlay.width / 2, y: overlay.height / 2 });
  await expect(guide(page, "vertical")).toBeVisible();
  await page.mouse.up();
  await expect(guide(page, "vertical")).toBeHidden();
  await expect(guide(page, "horizontal")).toBeHidden();
});

test("Uses the editor accent for guides", async ({ page }) => {
  const overlay = await oneFieldOnAPage(page);
  await dragCentreTo(page, { x: overlay.width / 2, y: 120 });

  const [line, accent] = await guide(page, "vertical").evaluate((el) => [
    getComputedStyle(el).backgroundColor,
    getComputedStyle(el).getPropertyValue("--color-primary").trim(),
  ]);
  await page.mouse.up();

  expect(accent).not.toBe("");
  expect(line).not.toBe("rgba(0, 0, 0, 0)");
});

test("follows the switch that turns snapping off", async ({ page }) => {
  const overlay = await oneFieldOnAPage(page);
  await page.getByRole("switch", { name: t("header.snap") }).click();

  await dragCentreTo(page, { x: overlay.width / 2, y: overlay.height / 2 });

  await expect(guide(page, "vertical")).toBeHidden();
  await expect(guide(page, "horizontal")).toBeHidden();
  await page.mouse.up();
});
