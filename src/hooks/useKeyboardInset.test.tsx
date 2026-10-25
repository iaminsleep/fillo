import { renderHook, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useKeyboardInset } from "./useKeyboardInset";

function fakeViewport(height: number, offsetTop = 0) {
  const listeners: Record<string, () => void> = {};
  vi.stubGlobal("visualViewport", {
    height,
    offsetTop,
    addEventListener: (name: string, fn: () => void) => (listeners[name] = fn),
    removeEventListener: () => {},
  });
  return {
    resizeTo(next: number) {
      (window.visualViewport as unknown as { height: number }).height = next;
      act(() => listeners.resize?.());
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("Keyboard inset", () => {
  it("Returns zero with the keyboard closed", () => {
    fakeViewport(window.innerHeight);
    expect(renderHook(() => useKeyboardInset()).result.current).toBe(0);
  });

  it("Reports the height covered by the keyboard", () => {

    const vv = fakeViewport(window.innerHeight);
    const { result } = renderHook(() => useKeyboardInset());
    vv.resizeTo(window.innerHeight - 320);
    expect(result.current).toBe(320);
  });

  it("Returns zero without VisualViewport", () => {
    vi.stubGlobal("visualViewport", undefined);
    expect(renderHook(() => useKeyboardInset()).result.current).toBe(0);
  });
});
