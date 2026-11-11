import { expect, test } from "@playwright/test";
import { LOCALE, rx, startsWith, t } from "./i18n";
import { saveTemplateWithField } from "./fixtures";

const HOST = `/e2e/fixtures/host.html?locale=${LOCALE}`;

test("Preserves host styles", async ({ page }) => {
  await page.goto(HOST);
  const shadowHost = page.locator("#fillo > [data-fillo-host]");
  await expect(shadowHost).toBeAttached();

  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background).toBe("rgb(255, 255, 255)");

  const headingMargin = await page.evaluate(() => {
    const h1 = document.querySelector("h1")!;
    return getComputedStyle(h1).marginTop;
  });
  expect(headingMargin).not.toBe("0px");

  const button = await page.evaluate(() => {
    const el = document.querySelector(".host-button")!;
    const style = getComputedStyle(el);
    return { radius: style.borderRadius, background: style.backgroundColor, font: style.fontFamily };
  });
  expect(button.radius).toBe("999px");
  expect(button.background).toBe("rgb(107, 92, 255)");
  expect(button.font).toContain("Georgia");
});

test("Keeps editor styles and portals inside the shadow root", async ({ page }) => {
  await page.goto(HOST);
  await expect(page.locator("#fillo > [data-fillo-host]")).toBeAttached();

  const strays = await page.evaluate(() => {

    const styles = document.querySelectorAll("head > style, head > link[rel=stylesheet]");
    return Array.from(styles)
      .filter((el) => !el.hasAttribute("data-fillo-fonts"))
      .filter((el) => !el.hasAttribute("data-fillo-properties"))
      .filter((el) => (el.textContent ?? "").includes("--color-primary"));
  });
  expect(strays).toHaveLength(0);

  const leftovers = await page.evaluate(() => {
    const tag = document.querySelector("style[data-fillo-properties]");
    return (tag?.textContent ?? "").replace(/@property\s+--[\w-]+\s*\{[^}]*\}/g, "").trim();
  });
  expect(leftovers).toBe("");

  const ourNodesInBody = await page.evaluate(
    () => document.body.querySelectorAll("[data-radix-portal], [data-fillo-root]").length,
  );
  expect(ourNodesInBody).toBe(0);
});

test("Renders editor styles inside the shadow root", async ({ page }) => {
  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root).toBeAttached();

  await expect(root.getByRole("navigation", { name: t("nav.main") })).toBeVisible();

  const ground = await page.evaluate(
    () => getComputedStyle(document.querySelector("[data-fillo-host]")!).backgroundColor,
  );

  expect(ground).toBe("rgb(18, 22, 28)");
});

test("Renders dialog styles inside the shadow root", async ({ page }) => {
  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await root.getByRole("button", { name: rx("dashboard.createTemplate") }).first().click();

  const dialog = root.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const placement = await page.evaluate(() => {
    const host = document.querySelector("[data-fillo-host]")!;
    const dialogEl = host.shadowRoot!.querySelector("[role=dialog]");
    const style = dialogEl ? getComputedStyle(dialogEl) : null;
    return {
      inShadow: Boolean(dialogEl),
      inHostBody: Boolean(document.body.querySelector("[role=dialog]")),

      padding: style?.padding ?? null,
      surface: style?.backgroundColor ?? null,
    };
  });
  expect(placement.inShadow).toBe(true);
  expect(placement.inHostBody).toBe(false);
  expect(placement.padding).toBe("24px");
  expect(placement.surface).toBe("rgb(25, 31, 39)");
});

test("Uses host colors for the accent", async ({ page }) => {

  await page.goto(`${HOST}&accent=%236b5cff&radius=8`);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root.getByRole("button", { name: rx("dashboard.createTemplate") }).first()).toBeVisible();

  const seen = await page.evaluate((label) => {
    const host = document.querySelector("[data-fillo-host]")!;
    const shadow = host.shadowRoot!;
    const button = Array.from(shadow.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(label),
    )!;
    const style = getComputedStyle(button);
    const read = (name: string) => getComputedStyle(host).getPropertyValue(name).trim();
    return {
      button: style.backgroundColor,
      radius: style.borderRadius,

      ring: read("--color-ring"),
      field: read("--color-field"),
      hover: read("--color-primary-hover"),
    };
  }, t("dashboard.createTemplate"));

  expect(seen.button).toBe("rgb(107, 92, 255)");

  expect(seen.radius).not.toBe("10px");
  expect(seen.ring.toLowerCase()).toContain("6b5cff");

  expect(seen.field).not.toContain("245");
  expect(seen.hover).not.toContain("245");
});

test("Shows host branding in About", async ({ page }) => {

  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root.getByRole("link", { name: t("branding.poweredBy") })).toHaveCount(0);

  await page.goto(`${HOST}&screen=settings`);
  await expect(root.getByRole("link", { name: t("branding.poweredBy") })).toBeVisible();
});

test("Positions notifications outside the layout flow", async ({ page }) => {

  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root.getByRole("navigation", { name: t("nav.main") })).toBeVisible();

  const rules = await page.evaluate(() => {
    const host = document.querySelector("[data-fillo-host]") as HTMLElement;
    const shadow = host.shadowRoot!;
    const sheets = [
      ...shadow.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((r) => r.cssText)),
      ...[...shadow.querySelectorAll("style")].map((s) => s.textContent ?? ""),
    ].join("\n");
    return {
      positioned: /\[data-sonner-toaster\][^{]*\{[^}]*position:\s*fixed/.test(sheets),
      ours: sheets.includes("data-fillo-scheme"),
    };
  });

  expect(rules).toEqual({ positioned: true, ours: true });
});

test("Backspace edits the text, not the blank", async ({ page }) => {

  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = page.locator("#fillo > [data-fillo-host]");
  await root.getByRole("link", { name: t("nav.templates") }).click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();

  const field = root.locator("[data-fill-field-id]").first();
  const input = field.locator("input, textarea").first();
  await input.click();
  await input.fill("Smith");
  await page.keyboard.press("Backspace");

  await expect(input).toHaveValue("Smit");
  await expect(root.locator("[data-fill-field-id]")).toHaveCount(1);

  await input.fill("");
  await page.keyboard.press("Backspace");
  await expect(root.locator("[data-fill-field-id]")).toHaveCount(1);
});

test.describe(() => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Ctrl+A selects text in the properties panel", async ({ page }) => {

    await saveTemplateWithField(page);
    await page.goto(HOST);

    const root = page.locator("#fillo > [data-fillo-host]");
    await root.getByRole("link", { name: t("nav.templates") }).click();
    await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
    await root.getByRole("menuitem", { name: t("templates.fill") }).click();
    await root.locator("[data-fill-field-id]").first().waitFor();
    await root.getByRole("button", { name: t("header.markup") }).click();
    await root.locator("[data-field-overlay]").first().waitFor();
    await root.locator("[data-fill-field-id]").first().click();

    const name = root.locator("#field-label");
    await name.click();
    await name.fill("Surname");
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Name");

    await expect(name).toHaveValue("Name");
  });
});

test("borders and shadows are drawn inside the shadow root", async ({ page }) => {

  await saveTemplateWithField(page);
  await page.goto(HOST);

  const root = page.locator("#fillo > [data-fillo-host]");
  await root.getByRole("link", { name: t("nav.templates") }).click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();
  await root.locator("[data-fill-field-id]").first().waitFor();
  await root.getByRole("button", { name: t("header.markup") }).click();
  await root.locator("[data-fill-field-id]").first().hover();

  const drawn = await page.evaluate(() => {
    const shadow = document.querySelector("[data-fillo-host]")!.shadowRoot!;
    const tail = shadow.querySelector('[data-testid="bubble-tail"]');
    const panel = shadow.querySelector(".shadow-panel");
    const style = (el: Element | null) => (el ? getComputedStyle(el) : null);
    return {
      tailWidth: style(tail)?.borderTopWidth ?? "missing",
      tailStyle: style(tail)?.borderTopStyle ?? "missing",
      panelShadow: style(panel)?.boxShadow ?? "missing",
    };
  });

  expect(drawn.tailStyle).toBe("solid");
  expect(Number.parseFloat(drawn.tailWidth)).toBeGreaterThan(4);
  expect(drawn.panelShadow).not.toBe("none");
});

test("Flattens shadows and preserves borders", async ({ page }) => {

  await page.setViewportSize({ width: 1500, height: 950 });
  await saveTemplateWithField(page);
  await page.goto(`${HOST}&elevation=flat`);

  const root = page.locator("#fillo > [data-fillo-host]");
  await root.getByRole("link", { name: t("nav.templates") }).click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();
  await root.locator("[data-fill-field-id]").first().click();

  const drawn = await page.evaluate(() => {
    const shadow = document.querySelector("[data-fillo-host]")!.shadowRoot!;

    const panel = [...shadow.querySelectorAll("aside")].find((el) => el.querySelector("input")) ?? null;
    const input = panel?.querySelector("input") ?? null;
    const style = (el: Element | null) => (el ? getComputedStyle(el) : null);
    if (!panel || !input) return { panelShadow: ["no properties column"], inputBorder: "missing" };
    return {
      panelShadow: (style(panel)?.boxShadow ?? "")
        .split(/,(?![^(]*\))/)
        .map((part) => part.trim())
        .filter((part) => part && part !== "none" && !/^rgba\(0, 0, 0, 0\)/.test(part) && !/0px 0px 0px 0px$/.test(part)),
      inputBorder: `${style(input)?.borderTopStyle}/${style(input)?.borderTopWidth}`,
    };
  });

  expect(drawn.panelShadow).toEqual([]);
  expect(drawn.inputBorder).toBe("solid/1px");
});

test("Aligns navigation and page content", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`${HOST}&nav=top`);
  const root = page.locator("#fillo > [data-fillo-host]");
  const header = root.locator("header");
  await expect(header.getByRole("navigation", { name: t("nav.main") })).toBeVisible();

  const mark = (await header.locator("svg").first().boundingBox())!;
  const heading = (await root.getByRole("heading", { level: 1 }).boundingBox())!;
  expect(Math.abs(mark.x - heading.x)).toBeLessThan(1.5);
});
