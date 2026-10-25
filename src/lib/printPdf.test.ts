

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { printPdf } from "./printPdf";

function frames(outcome: "load" | "error" | "never", view?: Partial<Window>) {
  const original = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string, ...rest) => {
    const el = original(tag as "iframe", ...rest);
    if (tag !== "iframe") return el;
    const frame = el as HTMLIFrameElement;
    Object.defineProperty(frame, "contentWindow", {
      configurable: true,
      get: () => (view === null ? null : { focus: vi.fn(), print: vi.fn(), ...view }),
    });

    let onLoad: (() => void) | null = null;
    let onError: (() => void) | null = null;
    Object.defineProperty(frame, "onload", {
      configurable: true,
      set: (fn) => {
        onLoad = outcome === "load" ? fn : null;
      },
      get: () => onLoad,
    });
    Object.defineProperty(frame, "onerror", {
      configurable: true,
      set: (fn) => {
        onError = outcome === "error" ? fn : null;
      },
      get: () => onError,
    });

    Object.defineProperty(frame, "src", {
      configurable: true,
      set() {
        if (outcome === "never") return;
        setTimeout(() => (outcome === "load" ? onLoad : onError)?.(), 0);
      },
      get: () => "",
    });
    return frame;
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("printing a built document", () => {
  it("asks the frame to print, and says it worked", async () => {
    const print = vi.fn();
    const focus = vi.fn();
    frames("load", { print, focus });

    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);

    expect(await done).toBe(true);
    expect(print).toHaveBeenCalledOnce();

    expect(focus).toHaveBeenCalledOnce();
  });

  it("Keeps the print frame in the layout", async () => {

    frames("load");
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);

    const frame = document.querySelector("iframe")!;
    expect(frame.style.display).not.toBe("none");
    expect(frame.style.position).toBe("fixed");
    await done;
  });

  it("leaves the frame in place while the dialog is open", async () => {
    frames("load");
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);
    await done;

    expect(document.querySelector("iframe")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("Reports print errors", async () => {
    frames("error");
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);
    expect(await done).toBe(false);
  });

  it("Times out when the PDF never loads", async () => {
    frames("never");
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await done).toBe(false);
  });

  it("reports a browser that will not print from a frame", async () => {

    frames("load", {
      print: () => {
        throw new Error("not allowed");
      },
    });
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);
    expect(await done).toBe(false);
  });

  it("Removes the frame after a print error", async () => {
    frames("error");
    const done = printPdf("blob:whatever");
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(document.querySelector("iframe")).toBeNull();
  });
});
