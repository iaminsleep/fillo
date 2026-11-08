import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { t } from "./i18n";

async function downloadLog(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: t("settings.downloadLog") }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^logs_session_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_UTC_/);
  return JSON.parse(await readFile(await download.path(), "utf8"));
}

test("Exports, restores, and disables session logs", async ({ page }) => {
  await page.goto("/dashboard");

  await page.getByRole("link", { name: t("nav.settings") }).click();

  const toggle = page.getByRole("switch", { name: t("settings.enableLogs") });
  await expect(toggle).toBeChecked();
  await page.evaluate(() => {
    const error = new Error("private text");
    error.stack = `Error: private text\n    at save (${location.origin}/src/pages/Test.tsx?private=text:14:20)\n    at handler (https://example.invalid/private:38:42)`;
    window.dispatchEvent(new ErrorEvent("error", { error }));
  });

  const first = await downloadLog(page);
  expect(first.events.map((event: { event: string }) => event.event)).toEqual(expect.arrayContaining([
    "session.start", "ui.action", "app.navigation", "window.error",
  ]));
  expect(first.events.map((event: { sequence: number }, i: number) => event.sequence === i + 1).every(Boolean)).toBe(true);
  expect(first.events.every((event: { time: string }) => !Number.isNaN(Date.parse(event.time)))).toBe(true);
  expect(JSON.stringify(first)).toContain("/src/pages/Test.tsx:14:20");
  expect(JSON.stringify(first)).toContain("<external>:38:42");
  expect(JSON.stringify(first)).not.toMatch(/private text|private=text|example\.invalid/);

  await page.reload();
  await expect(toggle).toBeChecked();
  const reloaded = await downloadLog(page);
  expect(reloaded.session.id).toBe(first.session.id);
  expect(reloaded.events).toEqual(expect.arrayContaining([expect.objectContaining({ event: "session.reload" })]));

  await toggle.click();
  await expect(toggle).not.toBeChecked();
  const disabled = await downloadLog(page);
  expect(disabled.events.at(-1)).toMatchObject({ event: "session.end", details: { reason: "disabled" } });
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { error: new Error("ignored") })));
  await page.reload();
  await expect(toggle).not.toBeChecked();
  expect(await downloadLog(page)).toEqual(disabled);
});

test("Logs field actions without entered values", async ({ page }) => {
  await page.goto("/dashboard");

  await page.getByRole("button", { name: t("dashboard.trySample") }).click();
  await expect(page).toHaveURL(/\/editor\//);
  const field = page.locator("[data-fill-field-id] input").first();
  await field.fill("private-field-content");
  await page.getByRole("button", { name: t("common.back") }).click();
  await page.getByRole("link", { name: t("nav.settings") }).click();

  const log = await downloadLog(page);
  expect(log.events).toEqual(expect.arrayContaining([
    expect.objectContaining({ event: "editor.open", details: expect.objectContaining({ page: 1 }) }),
    expect.objectContaining({ event: "editor.field_value_changed", details: { page: 1, field: 1, filled: true } }),
  ]));
  expect(JSON.stringify(log)).not.toMatch(/private-field-content|sample-form\.pdf/);
});

test("Closes the previous session on reopen", async ({ page, context }) => {
  await page.goto("/dashboard");

  await page.getByRole("link", { name: t("nav.settings") }).click();
  const first = await downloadLog(page);
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;

  const reopened = await context.newPage();
  await reopened.goto("/settings");
  const sessions = reopened.getByRole("combobox", { name: t("settings.logSession") });
  await expect(sessions.locator("option")).toHaveCount(2);
  await sessions.selectOption(first.session.id);
  const previous = await downloadLog(reopened);
  expect(previous.session.endedAt).toBeDefined();
  expect(previous.events.at(-1)).toMatchObject({
    event: "session.end", time: previous.session.endedAt, details: { reason: "pagehide" },
  });
});
