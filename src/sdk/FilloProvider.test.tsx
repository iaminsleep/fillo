import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createFillo, type FilloClient } from "./fillo";
import { FilloProvider, useFillo, useProvidedFillo } from "./FilloProvider";

function inside(client: FilloClient) {
  return ({ children }: { children: ReactNode }) => <FilloProvider client={client}>{children}</FilloProvider>;
}

describe("SDK provider", () => {
  it("hands its client to everything below it", () => {
    const client = createFillo();
    const { result } = renderHook(() => useFillo(), { wrapper: inside(client) });
    expect(result.current).toBe(client);
  });

  it("Requires a provider for embedded components", () => {
    expect(() => renderHook(() => useProvidedFillo())).toThrow(/FilloProvider/);
  });

  it("provides a local default for standalone screens", () => {
    const { result } = renderHook(() => useFillo());
    expect(result.current.renderIsLocal).toBe(true);
  });
});
