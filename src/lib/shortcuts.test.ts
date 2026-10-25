

import { describe, expect, it } from "vitest";
import { editorShortcut, isTypingTarget } from "./shortcuts";

type Press = Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "shiftKey">;

const press = (code: string, over: Partial<Press> = {}): Press => ({
  code,
  ctrlKey: true,
  metaKey: false,
  shiftKey: false,
  ...over,
});

describe("undo and redo", () => {
  it("reads the physical key, so the layout does not matter", () => {

    expect(editorShortcut(press("KeyZ"))).toBe("undo");
    expect(editorShortcut(press("KeyY"))).toBe("redo");
  });

  it("treats Ctrl+Shift+Z as redo", () => {
    expect(editorShortcut(press("KeyZ", { shiftKey: true }))).toBe("redo");
  });

  it("accepts Cmd as well as Ctrl", () => {
    expect(editorShortcut(press("KeyZ", { ctrlKey: false, metaKey: true }))).toBe("undo");
  });

  it("ignores the key without a modifier", () => {
    expect(editorShortcut(press("KeyZ", { ctrlKey: false }))).toBeNull();
  });
});

describe("saving", () => {
  it("Recognizes Ctrl+S across keyboard layouts", () => {
    expect(editorShortcut(press("KeyS"))).toBe("save");
  });
});

describe("duplicating and selecting all", () => {
  it("are Ctrl+D and Ctrl+A", () => {
    expect(editorShortcut(press("KeyD"))).toBe("duplicate");
    expect(editorShortcut(press("KeyA"))).toBe("selectAll");
  });

  it("leave Ctrl+Shift+D to the speech debug panel", () => {
    expect(editorShortcut({ ...press("KeyD"), shiftKey: true })).toBeNull();
  });
});

describe("where the keypress landed", () => {
  const element = (tagName: string) => ({ tagName }) as unknown as HTMLElement;

  it("Uses the input inside the shadow root", () => {

    const host = element("DIV");
    const input = element("INPUT");
    expect(isTypingTarget({ target: host, composedPath: () => [input, host] })).toBe(true);
  });

  it("says no for a keypress on the page itself", () => {
    const body = element("BODY");
    expect(isTypingTarget({ target: body, composedPath: () => [body] })).toBe(false);
  });

  it("Uses the target without a composed path", () => {
    expect(isTypingTarget({ target: element("TEXTAREA") })).toBe(true);
  });
});

describe("everything else", () => {
  it("Leaves other shortcuts alone", () => {
    for (const code of ["KeyX", "Digit1", "Enter", "ArrowDown"]) {
      expect(editorShortcut(press(code)), code).toBeNull();
    }
  });
});
