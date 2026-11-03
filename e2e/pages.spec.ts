import { expect, test, type Page } from "@playwright/test";
import { pattern, prefix, rx, startsWith, t } from "./i18n";
import { drawOneField, openTemplate } from "./fixtures";

test.use({ viewport: { width: 1440, height: 1400 } });

async function openThreePageTemplate(page: Page) {
  await openTemplate(page, 3);
  await expect(thumbs(page)).toHaveCount(3);
}

const oneFieldOnIt = new RegExp(`${pattern("pageStrip.tile", { count: 1 }).source}$`);

const tileSelector = `aside button[aria-label^="${prefix("pageStrip.tile")}"]`;
const thumbs = (page: Page) => page.locator(tileSelector);

const counter = (page: Page) => page.locator("span").filter({ hasText: /^\d+ \/ \d+$/ }).first();
const trash = (page: Page, n: number) =>
  page.getByRole("button", { name: t("pageStrip.remove", { page: n }) });
const dup = (page: Page, n: number) =>
  page.getByRole("button", { name: t("pageStrip.duplicate", { page: n }) });
const turn = (page: Page, n: number) =>
  page.getByRole("button", { name: t("pageStrip.rotate", { page: n }) });

async function tileLooksLike(page: Page, index: number): Promise<string> {
  const shape = await page.waitForFunction(({ selector, index }) => {
    const tile = document.querySelectorAll(selector)[index];
    if (!tile) return false;
    tile.scrollIntoView({ block: "nearest", behavior: "instant" });
    const canvas = tile.querySelector<HTMLCanvasElement>("canvas[width][height]");
    return canvas ? `${canvas.width}x${canvas.height}` : false;
  }, { selector: tileSelector, index }, { polling: 100, timeout: 12_000 });
  return await shape.jsonValue() as string;
}

test("Deletes a page from the sidebar", async ({ page }) => {
  await openThreePageTemplate(page);

  await thumbs(page).nth(1).hover();
  await trash(page, 2).click();

  await expect(thumbs(page)).toHaveCount(2);
  await expect(counter(page)).toHaveText("1 / 2");
  await expect(thumbs(page).nth(1)).toHaveAttribute("aria-label", startsWith("pageStrip.tile", { page: 2, count: "" }));
  await expect(page.getByText(t("editor.pageDeleted", { page: 2 }))).toBeVisible();
});

test("Deletes the focused page with Delete", async ({ page }) => {
  await openThreePageTemplate(page);

  await thumbs(page).nth(2).focus();
  await page.keyboard.press("Delete");

  await expect(thumbs(page)).toHaveCount(2);
});

test("Shows page controls on hover", async ({ page }) => {
  await openThreePageTemplate(page);

  const bar = page.getByTestId("page-actions-1");
  await expect(bar).toHaveCSS("opacity", "0");

  await thumbs(page).nth(0).hover();
  await expect(bar).toHaveCSS("opacity", "1");
});

test("Renders controls only for visible pages", async ({ page }) => {

  await openTemplate(page, 60);
  await expect(thumbs(page)).toHaveCount(60);

  await expect(page.getByTestId("page-actions-1")).toBeAttached();
  await expect(page.getByTestId("page-actions-60")).not.toBeAttached();

  await expect(async () => {
    await thumbs(page).nth(59).evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (p.scrollHeight > p.clientHeight) return p.scrollTo(0, p.scrollHeight);
      }
    });
    await expect(page.getByTestId("page-actions-60")).toBeAttached({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
});

test("deleting can be taken back", async ({ page }) => {
  await openThreePageTemplate(page);

  await thumbs(page).nth(1).hover();
  await trash(page, 2).click();
  await expect(thumbs(page)).toHaveCount(2);

  await page
    .locator("[data-sonner-toast]", { hasText: t("editor.pageDeleted", { page: 2 }) })
    .getByRole("button", { name: t("editor.undo") })
    .click();
  await expect(thumbs(page)).toHaveCount(3);

  await expect(counter(page)).toHaveText("1 / 3");
});

test("Prevents deleting the last page", async ({ page }) => {
  await openThreePageTemplate(page);

  await thumbs(page).nth(0).hover();
  await trash(page, 1).click();
  await expect(thumbs(page)).toHaveCount(2);
  await thumbs(page).nth(0).hover();
  await trash(page, 1).click();
  await expect(thumbs(page)).toHaveCount(1);

  await thumbs(page).nth(0).hover();
  await expect(trash(page, 1)).toHaveCount(0);
});

test("pages are not editable while filling a form", async ({ page }) => {
  await openThreePageTemplate(page);

  await drawOneField(page);
  await page.getByRole("button", { name: t("header.filling") }).click();
  await expect(page.getByRole("button", { name: t("header.markup") })).toBeVisible({ timeout: 30_000 });

  await thumbs(page).nth(0).hover();
  await expect(trash(page, 1)).toHaveCount(0);
});

test("Duplicates the page and its fields", async ({ page }) => {
  await openThreePageTemplate(page);
  await drawOneField(page);
  await expect(thumbs(page).nth(0)).toHaveAttribute("aria-label", oneFieldOnIt);

  await thumbs(page).nth(0).hover();
  await dup(page, 1).click();

  await expect(thumbs(page).nth(1)).toHaveAttribute("aria-label", oneFieldOnIt);
});

test("turning is remembered, so a second turn goes further", async ({ page }) => {
  await openThreePageTemplate(page);
  const upright = await tileLooksLike(page, 0);

  await thumbs(page).nth(0).hover();
  await turn(page, 1).click();
  await expect.poll(() => tileLooksLike(page, 0), { timeout: 20_000 }).not.toBe(upright);

  await thumbs(page).nth(0).hover();
  await turn(page, 1).click();

  await expect.poll(() => tileLooksLike(page, 0), { timeout: 20_000 }).toBe(upright);
});

async function moveTile(page: Page, pageNumber: number, direction: "up" | "down") {
  await thumbs(page).nth(pageNumber - 1).hover();
  const name =
    direction === "up"
      ? t("pageStrip.moveUp", { page: pageNumber })
      : t("pageStrip.moveDown", { page: pageNumber });
  await page.getByRole("button", { name }).click();
}

test("Moves a page down one position", async ({ page }) => {
  await openThreePageTemplate(page);
  const first = await tileLooksLike(page, 0);

  await moveTile(page, 1, "down");
  await expect(page.getByText(t("editor.pageMoved", { from: 1 }))).toBeVisible();
  await expect(thumbs(page)).toHaveCount(3);

  await expect(counter(page)).toHaveText("2 / 3");
  await expect.poll(() => tileLooksLike(page, 1), { timeout: 20_000 }).toBe(first);

  await moveTile(page, 2, "down");
  await expect.poll(() => tileLooksLike(page, 2), { timeout: 20_000 }).toBe(first);
});

test("Moves a page up one position", async ({ page }) => {
  await openThreePageTemplate(page);
  const third = await tileLooksLike(page, 2);

  await moveTile(page, 3, "up");

  await expect.poll(() => tileLooksLike(page, 1), { timeout: 20_000 }).toBe(third);
});

test("Disables moves beyond document boundaries", async ({ page }) => {
  await openThreePageTemplate(page);

  await thumbs(page).nth(0).hover();
  await expect(page.getByRole("button", { name: t("pageStrip.moveUp", { page: 1 }) })).toBeDisabled();

  await thumbs(page).nth(2).hover();
  await expect(page.getByRole("button", { name: t("pageStrip.moveDown", { page: 3 }) })).toBeDisabled();
});

test("page editing is closed once a version is kept", async ({ page }) => {
  await openThreePageTemplate(page);
  await drawOneField(page);

  await page.getByRole("button", { name: t("editor.createVersion") }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(t("editor.firstVersionBody1"));
  await dialog.getByRole("button", { name: t("editor.createVersion") }).click();

  await expect(page.getByText(rx("editor.versionCreated", { version: 2 }))).toBeVisible();
  await thumbs(page).nth(0).hover();
  await expect(trash(page, 1)).toHaveCount(0);
  await expect(turn(page, 1)).toHaveCount(0);
  await expect(dup(page, 1)).toHaveCount(0);
});

test("Cancels creation of the first version", async ({ page }) => {
  await openThreePageTemplate(page);
  await drawOneField(page);

  await page.getByRole("button", { name: t("editor.createVersion") }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("editor.checkAgain") }).click();

  await thumbs(page).nth(0).hover();
  await expect(trash(page, 1)).toBeVisible();
});

test.describe("Long documents", () => {
  test.setTimeout(180_000);

  const drawnThumbs = (page: Page) =>
    page.evaluate(
      () =>
        Array.from(document.querySelectorAll("aside canvas")).filter(

          (c) => (c as HTMLCanvasElement).width !== 300,
        ).length,
    );

  test("only draws the page tiles that are on screen", async ({ page }) => {
    await openTemplate(page, 60);
    await expect(thumbs(page)).toHaveCount(60);

    await page.waitForTimeout(4000);
    const drawn = await drawnThumbs(page);
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(15);
  });

  test("draws more of them as the list is scrolled", async ({ page }) => {
    await openTemplate(page, 60);
    await page.waitForTimeout(3000);
    const before = await drawnThumbs(page);

    await page.evaluate(() => {
      const aside = document.querySelector("aside")!;
      const box = Array.from(aside.querySelectorAll("*")).find(
        (el) => el.scrollHeight > el.clientHeight + 50,
      ) as HTMLElement | undefined;
      if (box) box.scrollTop = 4000;
    });

    await expect.poll(() => drawnThumbs(page), { timeout: 30_000 }).toBeGreaterThan(before);
  });
});

test("Limits suggestions in long documents", async ({ page }) => {
  test.setTimeout(180_000);

  await openTemplate(page, 60, 18);
  await page.waitForTimeout(6000);

  const rows = await page.locator("aside li").count();
  expect(rows).toBeGreaterThan(0);
  expect(rows).toBeLessThan(140);

  await expect(page.getByText(pattern("sidebar.moreElsewhere"))).toBeVisible();
  await expect(page.getByRole("button", { name: t("sidebar.acceptAll") })).toBeVisible();
});

test("Keeps typing responsive on 150-page PDFs", async ({ page }) => {
  test.setTimeout(240_000);

  async function perKeystrokeMs(pageCount: number): Promise<number> {
    await openTemplate(page, pageCount, 6);
    await page.waitForTimeout(3000);

    const accept = page.getByRole("button", { name: rx("sidebar.acceptAll") });
    if (await accept.count()) {
      await accept.first().click();
      await page.waitForTimeout(4000);
    }
    await page.getByRole("button", { name: t("header.filling") }).click();
    await page.waitForTimeout(1500);

    const input = page.locator("[data-fill-field-id] textarea, [data-fill-field-id] input").first();
    await input.click();

    const times: number[] = await input.evaluate(async (el) => {
      const box = el as HTMLTextAreaElement;
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const out: number[] = [];
      for (let i = 0; i < 20; i++) {
        const t0 = performance.now();
        box.setRangeText("a", box.selectionStart!, box.selectionEnd!, "end");
        box.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        out.push(performance.now() - t0);
      }
      return out.sort((a, b) => a - b);
    });
    return times[10];
  }

  const short = await perKeystrokeMs(3);
  const long = await perKeystrokeMs(150);
  console.log(`[typing] short=${Math.round(short)}ms long=${Math.round(long)}ms`);

  expect(long).toBeLessThan(short * 1.6);
});

test("Keeps the floating panel controls inside it", async ({ page }) => {
  test.setTimeout(120_000);

  await openTemplate(page, 1);
  await drawOneField(page);
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: t("header.filling") }).click();
  await expect(page.getByTestId("fill-navigator")).toBeVisible();

  const overflowing = await page.evaluate(() =>
    Array.from(
      document.querySelector('[data-testid="fill-navigator"]')!.querySelectorAll("div,span"),
    )
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${(el.className || "").toString().slice(0, 40)} ${el.scrollWidth}>${el.clientWidth}`),
  );
  expect(overflowing).toEqual([]);
});

test("Keeps the floating panel visible while scrolling", async ({ page }) => {
  test.setTimeout(120_000);

  await openTemplate(page, 4, 6);
  await drawOneField(page);
  await page.getByRole("button", { name: t("header.filling") }).click();

  await page.setViewportSize({ width: 1440, height: 700 });

  const panel = page.getByTestId("fill-navigator");
  await expect(panel).toBeVisible();
  const before = (await panel.boundingBox())!;

  expect(
    await panel.evaluate((el) => Boolean(el.closest("[data-pdf-scroll-container]"))),
  ).toBe(false);

  const container = page.locator("[data-pdf-scroll-container]").first();

  const viewer = (await container.boundingBox())!;
  expect(before.x + before.width).toBeLessThanOrEqual(viewer.x + viewer.width + 1);

  const scrolled = await container.evaluate((el) => {
    el.scrollTo({ top: 400 });
    return el.scrollTop;
  });

  expect(scrolled).toBeGreaterThan(100);

  await expect
    .poll(async () => Math.round((await panel.boundingBox())!.y))
    .toBe(Math.round(before.y));

  await expect(page.getByRole("button", { name: t("dictation.button") })).toBeVisible();
});
