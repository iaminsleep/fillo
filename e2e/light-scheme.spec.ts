import { expect, test } from "@playwright/test";
import { t } from "./i18n";

test.use({ viewport: { width: 1440, height: 900 } });

for (const colorScheme of ["light", "dark"] as const) {
  test(`the logo and Grid switch render correctly in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-fillo-scheme", colorScheme);
    const mark = page.locator("header svg path").first();
    await expect(mark).toHaveCSS("fill", "rgb(25, 31, 39)");
    await expect(mark).toHaveCSS("stroke", "rgb(245, 184, 61)");

    await page.getByRole("button", { name: t("dashboard.trySample") }).click();
    await page.getByRole("button", { name: t("header.markup"), exact: true }).click();

    const grid = page.getByRole("switch", { name: t("header.snap") });
    const thumb = grid.locator("span");
    const edgeGap = (side: "left" | "right") => thumb.evaluate((el, edge) => {
      const track = el.parentElement!.getBoundingClientRect();
      const knob = el.getBoundingClientRect();
      return Math.max(
        Math.abs(track[edge] - knob[edge]),
        Math.abs(track.top - knob.top),
        Math.abs(track.bottom - knob.bottom),
      );
    }, side);

    await expect(grid).toBeChecked();
    await expect(thumb).toHaveCSS("background-color", "rgb(245, 184, 61)");
    await expect.poll(() => edgeGap("right")).toBe(0);
    await grid.click();
    await expect(grid).not.toBeChecked();
    await expect(thumb).toHaveCSS("background-color", colorScheme === "light" ? "rgb(255, 255, 255)" : "rgb(237, 240, 245)");
    await expect.poll(() => edgeGap("left")).toBe(0);
  });
}

test("Follows system theme until a theme is selected", async ({ page }) => {
  const scheme = page.locator("html");
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await expect(scheme).toHaveAttribute("data-fillo-scheme", "light");

  const choice = page.getByRole("group", { name: t("settings.appearance") });
  await choice.getByRole("button", { name: t("settings.dark") }).click();
  await expect(scheme).toHaveAttribute("data-fillo-scheme", "dark");
  await page.reload();
  await expect(choice.getByRole("button", { name: t("settings.dark") })).toHaveAttribute("aria-pressed", "true");
  await expect(scheme).toHaveAttribute("data-fillo-scheme", "dark");

  await choice.getByRole("button", { name: t("settings.system") }).click();
  await expect(scheme).toHaveAttribute("data-fillo-scheme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(scheme).toHaveAttribute("data-fillo-scheme", "dark");
});
