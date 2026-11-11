import { expect, type Page } from "@playwright/test";
import { anyOf, t } from "../i18n";

export function minimalPdf(pageCount = 1, linesPerPage = 1): Buffer {
  const content = `BT /F1 12 Tf 72 700 Td (Full name __________________) Tj ET`;

  const pageObjs: string[] = [];
  const kids: string[] = [];
  for (let i = 0; i < pageCount; i += 1) {
    const pageNo = 3 + i * 2;
    const rules = Array.from(
      { length: linesPerPage },
      (_, r) => `BT /F1 12 Tf 72 ${660 - r * 30} Td (Line ${r} ${"_".repeat(40)}) Tj ET`,
    ).join(" ");
    const body = `BT /F1 24 Tf 72 700 Td (PAGE ${i + 1}) Tj ET ${content} ${rules}`;
    kids.push(`${pageNo} 0 R`);
    pageObjs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${pageNo + 1} 0 R ` +
        `/Resources << /Font << /F1 ${3 + pageCount * 2} 0 R >> >> >>`,
    );
    pageObjs.push(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
  }
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pageCount} >>`,
    ...pageObjs,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

export async function openTemplate(
  page: Page,
  pageCount = 1,
  linesPerPage = 1,
): Promise<void> {
  await page.goto("/templates");

  await page.getByRole("button", { name: t("dashboard.createTemplate") }).first().click();

  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({
    name: "blank.pdf",
    mimeType: "application/pdf",
    buffer: minimalPdf(pageCount, linesPerPage),
  });
  await page.getByRole("dialog").getByRole("button", { name: t("common.create") }).click();
  await expect(page.getByRole("button", { name: t("header.filling") })).toBeVisible({ timeout: 60_000 });
}

export async function drawOneField(page: Page): Promise<void> {
  await page.getByRole("button", { name: t("header.draw") }).click();
  const overlay = page.locator("[data-field-overlay]");
  const box = (await overlay.boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 145);
  await page.mouse.up();
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    const confirm = dialog
      .getByRole("button", { name: anyOf("common.add", "common.create", "common.ok", "common.ready") })
      .first();

    try {
      await confirm.click({ timeout: 15_000 });
    } catch {
      await confirm.click({ timeout: 15_000 });
    }
  }
  await expect(page.locator("[data-fill-field-id]")).not.toHaveCount(0);
}

export async function saveTemplateWithField(page: Page): Promise<void> {
  await openTemplate(page);
  await drawOneField(page);
  await page.getByRole("button", { name: t("header.saveDraft"), exact: true }).click();
  await expect(page.getByText(t("editor.draftSaved"), { exact: true })).toBeVisible();
}

export async function buildPdf(page: Page): Promise<void> {
  await page.getByRole("button", { name: t("header.buildPdf") }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("common.ready") }).click();
}
