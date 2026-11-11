import { expect, test } from "@playwright/test";
import { LOCALE, startsWith, t } from "./i18n";
import { saveTemplateWithField } from "./fixtures";

const HOST = `/e2e/fixtures/host.html?locale=${LOCALE}`;

async function openForFilling(root: import("@playwright/test").Locator) {
  await root.getByRole("link", { name: t("nav.templates") }).click();
  await root.getByRole("button", { name: startsWith("templates.rowActions", { name: "" }) }).first().click();
  await root.getByRole("menuitem", { name: t("templates.fill") }).click();
  await root.locator("[data-fill-field-id]").first().waitFor();
}

test("Reports field edits to the host", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await openForFilling(root);

  const field = root.locator("[data-fill-field-id]").first();
  await field.click();
  await field.locator("input, textarea").first().fill("Smith");

  await expect(page.locator("[data-host-events]")).toContainText("onFieldChange");
  await expect(page.locator("[data-host-events]")).toContainText("Smith");
});

test("Exports a PDF from a host button", async ({ page }) => {
  await saveTemplateWithField(page);
  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await openForFilling(root);

  const field = root.locator("[data-fill-field-id]").first();
  await field.click();
  await field.locator("input, textarea").first().fill("John Smith");

  await page.getByRole("button", { name: "Build document from CRM" }).click();

  const events = page.locator("[data-host-events]");
  await expect(events).toContainText("PDF built", { timeout: 60_000 });

  await expect(events).toContainText("onDocumentRendered");

  await expect(root.getByRole("dialog")).toHaveCount(0);
});

test("Uses the shared accent in light mode", async ({ page }) => {
  await page.goto(`${HOST}&scheme=light`);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root.getByRole("navigation", { name: t("nav.main") })).toBeVisible();

  const seen = await page.evaluate((label) => {
    const host = document.querySelector("[data-fillo-host]")!;
    const style = getComputedStyle(host);
    const shadow = host.shadowRoot!;
    const button = Array.from(shadow.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(label),
    )!;
    return {
      ground: style.backgroundColor,
      scheme: style.colorScheme,
      accent: style.getPropertyValue("--color-primary").trim(),
      accentButton: getComputedStyle(button).backgroundColor,
      ink: style.getPropertyValue("--color-accent-ink").trim(),
    };
  }, t("dashboard.createTemplate"));

  expect(seen.ground).toBe("rgb(244, 246, 249)");
  expect(seen.scheme).toBe("light");

  expect(seen.accent).toBe("#f5b83d");
  expect(seen.accentButton).toBe("rgb(245, 184, 61)");

  expect(seen.ink).not.toBe("");
});

test("Defaults to dark mode", async ({ page }) => {
  await page.goto(HOST);
  const root = page.locator("#fillo > [data-fillo-host]");
  await expect(root.getByRole("navigation", { name: t("nav.main") })).toBeVisible();
  const ground = await page.evaluate(
    () => getComputedStyle(document.querySelector("[data-fillo-host]")!).backgroundColor,
  );
  expect(ground).toBe("rgb(18, 22, 28)");
});
