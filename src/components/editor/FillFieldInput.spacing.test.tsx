

import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FillFieldInput } from "./FillFieldInput";
import type { TemplateField } from "@/types";

const field = (over: Partial<TemplateField["style"]> = {}): TemplateField => ({
  id: "notes",
  type: "multiline",
  x: 10,
  y: 10,
  width: 300,
  height: 100,
  required: false,
  multiline: true,
  style: {
    font_family: "handwriting",
    font_size: 12,
    font_weight: "normal",
    align: "left",
    ...over,
  },
});

function mount(f: TemplateField, scale = 1) {
  render(
    <FillFieldInput
      field={f}
      scale={scale}
      value=""
      selected={false}
      focusRequest={false}
      onSelect={() => {}}
      onChange={() => {}}
      onTab={() => {}}
      onFocusHandled={() => {}}
    />,
  );
  return screen.getByRole("textbox") as HTMLTextAreaElement;
}

afterEach(cleanup);

describe("multiline line spacing", () => {
  it("steps by the spacing measured off the document", () => {
    const el = mount(field({ line_height: 26 }));
    expect(el.style.lineHeight).toBe("26px");
  });

  it("scales the spacing with the page zoom", () => {
    const el = mount(field({ line_height: 26 }), 2);
    expect(el.style.lineHeight).toBe("52px");
  });

  it("adds no padding above the first line", () => {

    const el = mount(field({ line_height: 26 }));
    expect(el.className).toContain("py-0");
    expect(el.className).not.toContain("py-0.5");
  });

  it("does not use a CSS line height that ignores the document", () => {
    const el = mount(field({ line_height: 26 }));
    expect(el.className).not.toContain("leading-tight");
  });

  it("Uses default spacing without measurements", () => {
    const el = mount(field({ font_size: 12 }));

    expect(parseFloat(el.style.lineHeight)).toBeCloseTo(12 / 0.72, 3);
  });

  it("Supports line spacing below the font height", () => {

    const el = mount(field({ font_size: 20, line_height: 16 }));
    expect(parseFloat(el.style.lineHeight)).toBe(16);
  });
});
