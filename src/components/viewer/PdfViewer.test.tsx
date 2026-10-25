

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", NoResize);

const acquirePdf = vi.fn();
const releasePdf = vi.fn();

vi.mock("@/lib/pdfDocument", () => ({
  acquirePdf: (url: string) => acquirePdf(url),
  releasePdf: (url: string) => releasePdf(url),
}));
vi.mock("@/lib/pdfWorker", () => ({ pdfWorker: async () => ({}) }));

import { I18nProvider } from "@/i18n";
import { ru } from "@/i18n/dictionary/ru";
import { PdfViewer } from "./PdfViewer";

const FAILED = ru.viewer.loadFailed;

const PAGE = { page: 1, pageWidthPts: 595, pageHeightPts: 842, zoomMode: 100 } as const;

function viewer(url: string) {
  return (
    <I18nProvider locale="ru">
      <PdfViewer url={url} {...PAGE} />
    </I18nProvider>
  );
}

function view(url: string) {
  return render(viewer(url));
}

const aDocument = { numPages: 1, getPage: vi.fn(), destroy: vi.fn() };

afterEach(() => {
  acquirePdf.mockReset();
  releasePdf.mockReset();
});

describe("Missing PDF URL", () => {
  it("Ignores cancelled renders", async () => {
    view("");
    await waitFor(() => expect(screen.queryByText(FAILED)).toBeNull());
    expect(acquirePdf).not.toHaveBeenCalled();
  });
});

describe("PDF URL changes", () => {
  it("cannot report over the document that replaced it", async () => {

    let rejectFirst: (reason: unknown) => void = () => {};
    acquirePdf.mockImplementationOnce(
      () => new Promise((_, reject) => (rejectFirst = reject)),
    );
    acquirePdf.mockImplementationOnce(() => Promise.resolve(aDocument));

    const { rerender } = view("blob:first");
    rerender(viewer("blob:second"));
    await waitFor(() => expect(acquirePdf).toHaveBeenCalledTimes(2));

    rejectFirst(new Error("cancelled"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByText(FAILED)).toBeNull();
  });
});

describe("PDF load errors", () => {
  it("Reports genuine render errors", async () => {
    acquirePdf.mockRejectedValueOnce(new Error("broken"));
    view("blob:broken");
    expect(await screen.findByText(FAILED)).not.toBeNull();
  });
});
