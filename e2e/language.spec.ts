import { expect, test } from "@playwright/test";
import { DICTIONARIES } from "../src/i18n/translate";
import { LOCALE } from "./i18n";

test.use({ viewport: { width: 1280, height: 900 } });

const from = DICTIONARIES[LOCALE];
const to = DICTIONARIES[LOCALE === "ru" ? "en" : "ru"];
const other: "ru" | "en" = LOCALE === "ru" ? "en" : "ru";

test("Saves the selected language", async ({ page }) => {
  await page.goto("/dashboard");


  const nav = page.getByRole("navigation", { name: from.nav.main });
  await expect(nav.getByRole("link", { name: from.nav.templates })).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel(from.common.language).selectOption(other);

  await expect(page.getByRole("link", { name: to.nav.templates })).toBeVisible();
  await expect(page.getByRole("heading", { name: to.settings.title, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: from.nav.templates })).toHaveCount(0);

  await expect(page.locator("html")).toHaveAttribute("lang", other);
  await expect(page).toHaveTitle(to.app.title);

  await page.reload();
  await expect(page.getByRole("link", { name: to.nav.templates })).toBeVisible();
});
