import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FilloRoot } from "./FilloRoot";

const HINT = "Set a height on its container";

function mount() {
  render(
    <div>
      <FilloRoot controller={{ current: null }} access="full">
        <p>editor</p>
      </FilloRoot>
    </div>,
  );
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Embedded editor height", () => {
  it("Warns when the container has no height", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining(HINT)));
  });

  it("Accepts a container with height", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(900);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(900);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount();
    await nextFrame();
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining(HINT));
  });

  it("Suppresses the warning in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mount();
    await nextFrame();
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining(HINT));
  });
});
