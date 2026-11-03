import { expect, test, type Page } from "@playwright/test";
import { rx, t } from "./i18n";
import { drawOneField, openTemplate } from "./fixtures";

const DESKTOP = { width: 1920, height: 1080 };
const LAPTOP = { width: 1366, height: 768 };
const TABLET_LANDSCAPE = { width: 1024, height: 768 };
const TABLET_PORTRAIT = { width: 768, height: 1024 };
const PHONE_PORTRAIT = { width: 390, height: 844 };
const PHONE_LANDSCAPE = { width: 844, height: 390 };

async function editorWithField(page: Page): Promise<string> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTemplate(page, 3, 4);
  await drawOneField(page);
  await page.keyboard.press("Control+s");
  await expect(page.getByText(t("fill.draftSaved")).first()).toBeVisible();
  return page.url().split("/editor/")[1].split("?")[0];
}

async function documentShare(page: Page): Promise<number> {
  return page.evaluate(() => {
    const viewer = document.querySelector("[data-pdf-scroll-container]");
    if (!viewer) return 0;
    const r = viewer.getBoundingClientRect();
    return (r.width * r.height) / (window.innerWidth * window.innerHeight);
  });
}

const ALL = [
  ["1920×1080", DESKTOP],
  ["1366×768", LAPTOP],
  ["1024×768", TABLET_LANDSCAPE],
  ["768×1024", TABLET_PORTRAIT],
  ["390×844", PHONE_PORTRAIT],
  ["844×390", PHONE_LANDSCAPE],
] as const;

test("Keeps the document prominent at each breakpoint", async ({ page }) => {
  const id = await editorWithField(page);

  for (const [name, size] of ALL) {
    await page.setViewportSize(size);
    await page.goto(`/editor/${id}`);
    await expect(page.locator("[data-pdf-scroll-container]")).toBeVisible();
    await page.waitForTimeout(500);

    const share = await documentShare(page);

    expect(share, `${name}: document occupies ${(share * 100).toFixed(0)}% of viewport`).toBeGreaterThan(
      0.5,
    );
  }
});

test("below 1280 no panel stands beside the page", async ({ page }) => {
  const id = await editorWithField(page);

  for (const [name, size] of ALL) {
    await page.setViewportSize(size);
    await page.goto(`/editor/${id}`);
    await expect(page.locator("[data-pdf-scroll-container]")).toBeVisible();
    const sidebars = page.locator("aside");
    if (size.width >= 1280) {
      await expect(sidebars, `${name}: three columns`).toHaveCount(2);
    } else {
      await expect(page.getByRole("button", { name: t("sidebar.pages") })).toBeVisible();
      await expect(sidebars, `${name}: no side panels`).toHaveCount(0);
    }
  }
});

test.describe("on a tablet", () => {
  test.use({ viewport: TABLET_PORTRAIT });

  test("each panel opens from the bar and closes again", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize(TABLET_PORTRAIT);
    await page.goto(`/editor/${id}`);
    await page.waitForTimeout(600);

    for (const name of [t("sidebar.pages"), t("panels.fields"), t("properties.title")]) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByRole("dialog")).toContainText(name === t("panels.fields") ? rx("sidebar.formFields") : /./);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
    }
  });

  test("markup tools are available on a tablet", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize(TABLET_PORTRAIT);
    await page.goto(`/editor/${id}`);
    await page.waitForTimeout(600);

    await page.getByRole("button", { name: t("header.markup") }).click();
    await page.getByRole("button", { name: t("panels.tools") }).click();
    await expect(page.getByRole("button", { name: t("header.draw") })).toBeVisible();
    await expect(page.getByRole("button", { name: t("header.suggestFields") })).toBeVisible();
  });
});

test.describe("filling on a phone", () => {
  test.use({ viewport: PHONE_PORTRAIT });

  test("stepping between fields never needs a panel", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize(PHONE_PORTRAIT);
    await page.goto(`/editor/${id}?mode=fill`);
    await page.waitForTimeout(900);

    await expect(page.getByRole("button", { name: t("fill.nextField") })).toBeVisible();
    await expect(page.getByRole("button", { name: t("fill.previousField") })).toBeVisible();
    await expect(page.getByRole("button", { name: t("dictation.button") })).toBeVisible();

    const control = page.locator("input[id^='field-value-'], textarea[id^='field-value-']").first();
    await control.fill("Smith");
    await expect(control).toHaveValue("Smith");
  });

  test("Keeps the active field clear of toolbars", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize(PHONE_PORTRAIT);
    await page.goto(`/editor/${id}?mode=fill`);
    await page.waitForTimeout(900);

    const field = page.locator("[data-fill-field-id]").first();
    await field.scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: t("fill.nextField") }).click();
    await page.waitForTimeout(800);

    const clear = await page.evaluate(() => {
      const el = document.querySelector("[data-fill-field-id]");
      const bars = [...document.querySelectorAll("[data-covers-canvas]")];
      if (!el || bars.length === 0) return false;
      const f = el.getBoundingClientRect();
      const top = Math.min(...bars.map((b) => b.getBoundingClientRect().top));
      return f.bottom <= top + 1;
    });
    expect(clear, "field must be above bottom panels").toBe(true);
  });
});

test.describe("zooming on a touch screen", () => {
  test.use({ viewport: PHONE_PORTRAIT, hasTouch: true });

  test("Keeps manual zoom until field selection changes", async ({ page }) => {
    await page.goto("/dashboard");

    await page.getByRole("button", { name: t("dashboard.trySample") }).click();

    const view = page.getByTestId("view-capsule");
    const zoom = view.getByText(/^\d+%$/);
    await expect(zoom).toHaveText("133%");

    await view.getByRole("button", { name: t("header.zoomOut"), exact: true }).click();
    await expect(zoom).toHaveText("123%", { timeout: 5000 });
    await view.getByRole("button", { name: t("header.fitWidth"), exact: true }).click();
    await expect(zoom).toHaveText(/^\d{2}%$/, { timeout: 5000 });

    await page.getByRole("button", { name: t("fill.nextField") }).click();
    await expect(zoom).toHaveText("133%");
  });
});

test.describe("in landscape on a phone", () => {
  test.use({ viewport: PHONE_LANDSCAPE });

  test("Keeps the canvas and tools visible in landscape", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize(PHONE_LANDSCAPE);
    await page.goto(`/editor/${id}`);

    await expect.poll(() => documentShare(page)).toBeGreaterThan(0.5);
    await expect(page.getByRole("button", { name: t("properties.title") })).toBeVisible();

    const bar = page.locator("[data-covers-canvas]").first();
    const mode = (await bar.getByRole("switch").boundingBox())!;
    const field = (await bar.getByRole("textbox").boundingBox())!;
    expect(mode.x + mode.width).toBeLessThan(field.x);
  });
});

test.describe("folding the side panels", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("gives the document the room back", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/editor/${id}`);
    await page.waitForTimeout(600);

    const withPanels = await documentShare(page);

    await page.getByRole("button", { name: t("panels.hidePages") }).click();
    await page.getByRole("button", { name: t("panels.hideProperties") }).click();
    await page.waitForTimeout(400);

    expect(await documentShare(page)).toBeGreaterThan(withPanels * 1.3);
    await expect(page.locator("aside")).toHaveCount(0);

    await page.getByRole("button", { name: t("panels.showPages") }).click();
    await expect(page.locator("aside")).toHaveCount(1);
  });

  test("Toggles panels with bracket shortcuts", async ({ page }) => {
    const id = await editorWithField(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/editor/${id}`);
    await page.waitForTimeout(600);
    await expect(page.locator("aside")).toHaveCount(2);

    await page.keyboard.press("[");
    await expect(page.locator("aside")).toHaveCount(1);
    await page.keyboard.press("]");
    await expect(page.locator("aside")).toHaveCount(0);
    await page.keyboard.press("[");
    await page.keyboard.press("]");
    await expect(page.locator("aside")).toHaveCount(2);
  });
});

test("Centers tools and right-aligns document actions", async ({ page }) => {

  await editorWithField(page);

  const commands = page.getByTestId("editor-command-bar");
  const modeSwitch = page.getByRole("group", { name: t("header.mode") });
  const centreOf = async (element: import("@playwright/test").Locator) => {
    const box = (await element.boundingBox())!;
    return box.x + box.width / 2;
  };

  const header = await centreOf(page.locator("header").first());
  const expectRight = async (name: string) => {
    const action = page.getByRole("button", { name, exact: true });
    await expect(action).toBeVisible();
    await expect(commands.getByRole("button", { name, exact: true })).toHaveCount(0);
    expect(await centreOf(action)).toBeGreaterThan(header);
  };
  await expectRight(t("header.saveDraft"));
  await expectRight(t("editor.createVersion"));
  await expect(commands.getByRole("button", { name: t("header.draw") })).toBeVisible();
  expect(Math.abs((await centreOf(modeSwitch)) - header)).toBeLessThanOrEqual(2);
  expect(Math.abs((await centreOf(commands)) - header)).toBeLessThanOrEqual(2);

  await page.getByRole("button", { name: t("header.filling") }).click();
  await expectRight(t("header.buildPdf"));
  await expectRight(t("header.preview"));
  await expectRight(t("print.action"));
  await expect(commands.getByRole("button", { name: t("header.clear"), exact: true })).toBeVisible();

  expect(Math.abs((await centreOf(modeSwitch)) - header)).toBeLessThanOrEqual(2);
  expect(Math.abs((await centreOf(commands)) - header)).toBeLessThanOrEqual(2);

  const capsule = await page.getByTestId("view-capsule").boundingBox();
  const viewer = await page.locator("[data-pdf-scroll-container]").boundingBox();
  expect(capsule!.y + capsule!.height).toBeLessThan(viewer!.y + viewer!.height);
  expect(Math.abs((capsule!.x + capsule!.width / 2) - (viewer!.x + viewer!.width / 2))).toBeLessThanOrEqual(2);
});

test.describe("Tall properties panel", () => {
  test.use({ viewport: PHONE_PORTRAIT });

  test("Scrolls properties on short screens", async ({ page }) => {

    await page.setViewportSize({ width: 1440, height: 900 });
    await openTemplate(page, 1, 24);
    await drawOneField(page);
    await page.keyboard.press("Control+s");
    await expect(page.getByText(t("fill.draftSaved")).first()).toBeVisible();

    await page.setViewportSize(PHONE_PORTRAIT);
    await page.getByRole("navigation").getByRole("button", { name: t("panels.fields") }).click();

    const body = page.locator('[data-fillo-sheet="bottom"] > div').last();
    await expect(body).toBeVisible();
    const size = await body.evaluate((el) => ({
      client: el.clientHeight,
      overflow: getComputedStyle(el).overflowY,
    }));

    expect(size.client).toBeGreaterThan(40);

    expect(size.overflow).toBe("auto");
  });
});
