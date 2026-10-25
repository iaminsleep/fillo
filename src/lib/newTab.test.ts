

import { afterEach, describe, expect, it, vi } from "vitest";
import { openPendingTab } from "./newTab";

function stubWindowOpen(result: Partial<Window> | null) {
  const open = vi.fn(() => result as Window | null);
  vi.stubGlobal("open", open);
  return open;
}

function fakeTab() {
  return {
    location: { href: "" },
    document: { write: vi.fn() },
    close: vi.fn(),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("claiming a tab", () => {
  it("Opens the preview tab immediately", () => {
    const tab = fakeTab();
    const open = stubWindowOpen(tab as unknown as Window);

    openPendingTab("Loading…");

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith("", "_blank");
  });

  it("Reuses the preview tab", () => {
    const tab = fakeTab();
    const open = stubWindowOpen(tab as unknown as Window);

    const pending = openPendingTab("Loading…");
    pending.show("blob:fake");

    expect(tab.location.href).toBe("blob:fake");
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("closes it when the work it was waiting for falls through", () => {
    const tab = fakeTab();
    stubWindowOpen(tab as unknown as Window);

    openPendingTab("Loading…").cancel();

    expect(tab.close).toHaveBeenCalled();
  });

  it("Handles an inaccessible preview document", () => {
    const tab = fakeTab();
    tab.document.write = vi.fn(() => {
      throw new Error("sandboxed");
    });
    stubWindowOpen(tab as unknown as Window);

    const pending = openPendingTab("Loading…");
    pending.show("blob:fake");

    expect(pending.blocked).toBe(false);
    expect(tab.location.href).toBe("blob:fake");
  });
});

describe("Blocked preview tabs", () => {
  it("reports it, so the caller can offer another way through", () => {
    stubWindowOpen(null);

    const pending = openPendingTab("Loading…");

    expect(pending.blocked).toBe(true);

    expect(() => {
      pending.show("blob:fake");
      pending.cancel();
    }).not.toThrow();
  });
});
