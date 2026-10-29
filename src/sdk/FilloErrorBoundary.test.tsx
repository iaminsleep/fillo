

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { I18nProvider } from "@/i18n";
import { ru } from "@/i18n/dictionary/ru";
import { FilloErrorBoundary } from "./FilloErrorBoundary";

function Boom(): never {
  throw new Error("Field did not render");
}

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  consoleError.mockRestore();
});

function mount(onError?: (error: Error) => void) {
  return render(
    <I18nProvider locale="ru">
      <div data-testid="host">
        <FilloErrorBoundary onError={onError}>
          <Boom />
        </FilloErrorBoundary>
      </div>
    </I18nProvider>,
  );
}

describe("Render failures", () => {
  it("Shows the editor error screen", () => {
    mount();
    expect(screen.queryByText(ru.crash.title)).not.toBeNull();
  });

  it("leaves the tree around it standing", () => {

    mount();
    expect(screen.queryByTestId("host")).not.toBeNull();
  });

  it("offers a way back", () => {
    mount();
    expect(screen.queryByRole("button", { name: ru.crash.retry })).not.toBeNull();
  });

  it("tells the host, so it lands in their log too", () => {
    const onError = vi.fn();
    mount(onError);
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
    expect((onError.mock.calls[0][0] as Error).message).toBe("Field did not render");
  });

  it("survives a host whose own handler throws", () => {

    mount(() => {
      throw new Error("logging is down");
    });
    expect(screen.queryByText(ru.crash.title)).not.toBeNull();
  });
});

describe("Successful render", () => {
  it("Hides the error screen when rendering succeeds", () => {
    render(
      <I18nProvider locale="ru">
        <FilloErrorBoundary>
          <p>Regular editor</p>
        </FilloErrorBoundary>
      </I18nProvider>,
    );
    expect(screen.queryByText("Regular editor")).not.toBeNull();
    expect(screen.queryByText(ru.crash.title)).toBeNull();
  });
});
