

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EditorBoxProvider, useEditorLayout } from "./useEditorLayout";

vi.stubGlobal("matchMedia", (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));
vi.stubGlobal("innerWidth", 1440);
vi.stubGlobal("innerHeight", 900);

type Layout = ReturnType<typeof useEditorLayout>;

function layoutFor(size: { width: number; height: number } | null): Layout {
  let seen: Layout | null = null;
  function Probe() {
    seen = useEditorLayout();
    return null;
  }
  render(
    <EditorBoxProvider size={size}>
      <Probe />
    </EditorBoxProvider>,
  );
  return seen!;
}

describe("Container breakpoints", () => {
  it("Docks panels on wide screens", () => {
    expect(layoutFor({ width: 1440, height: 900 }).docked).toBe(true);
  });

  it("does not, at half of a wide window", () => {

    const layout = layoutFor({ width: 640, height: 900 });
    expect(layout.docked).toBe(false);
    expect(layout.size).toBe("mobile");
  });

  it("keeps one panel beside the page in between", () => {
    expect(layoutFor({ width: 900, height: 900 }).size).toBe("tablet");
  });

  it("calls a tall narrow box portrait", () => {
    expect(layoutFor({ width: 600, height: 900 }).portrait).toBe(true);
    expect(layoutFor({ width: 900, height: 600 }).portrait).toBe(false);
  });

  it("Combines toolbars at low height", () => {
    expect(layoutFor({ width: 900, height: 400 }).short).toBe(true);
    expect(layoutFor({ width: 900, height: 900 }).short).toBe(false);
  });
});

describe("Unmeasured container", () => {
  it("Uses window dimensions outside an embed", () => {

    expect(layoutFor(null).docked).toBe(true);
  });
});
