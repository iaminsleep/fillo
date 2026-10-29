

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useRef, type ReactNode } from "react";
import {
  FilloInstanceProvider,
  useFilloInstance,
  useIsOurEvent,
  useNewInstance,
  useRootNode,
} from "./instance";
import type { EditorController } from "./controller";

function shadowHost(): { host: HTMLElement; shadow: ShadowRoot } {
  const host = document.createElement("div");
  document.body.appendChild(host);
  return { host, shadow: host.attachShadow({ mode: "open" }) };
}

function InInstance({ shadow, children }: { shadow: ShadowRoot; children: ReactNode }) {
  const controller = useRef<EditorController | null>(null);
  const instance = useNewInstance(shadow, controller, "full");
  if (!instance) return null;
  return <FilloInstanceProvider value={instance}>{children}</FilloInstanceProvider>;
}

describe("where our elements are looked for", () => {
  it("Uses the document by default", () => {
    let seen: Document | ShadowRoot | null = null;
    function Probe() {
      seen = useRootNode();
      return null;
    }
    render(<Probe />);
    expect(seen).toBe(document);
  });

  it("Uses the editor shadow root", () => {
    const { shadow } = shadowHost();
    shadow.innerHTML = `<div data-fill-field-id="name"></div>`;

    expect(document.querySelector("[data-fill-field-id]")).toBeNull();

    let seen: Document | ShadowRoot | null = null;
    function Probe() {
      seen = useRootNode();
      return null;
    }
    render(
      <InInstance shadow={shadow}>
        <Probe />
      </InInstance>,
    );
    expect(seen).toBe(shadow);
    expect(seen!.querySelector("[data-fill-field-id]")).not.toBeNull();
  });

  it("differs between two editors on one page", () => {
    const first = shadowHost().shadow;
    const second = shadowHost().shadow;
    const seen: (Document | ShadowRoot)[] = [];
    function Probe() {
      seen.push(useRootNode());
      return null;
    }
    render(
      <>
        <InInstance shadow={first}>
          <Probe />
        </InInstance>
        <InInstance shadow={second}>
          <Probe />
        </InInstance>
      </>,
    );
    expect(seen).toEqual([first, second]);
  });
});

describe("whose keystroke it was", () => {

  function verdictFor(judge: (e: Event) => boolean, source: Element): boolean | null {
    let verdict: boolean | null = null;
    const listener = (e: Event) => {
      verdict = judge(e);
    };
    window.addEventListener("keydown", listener);
    source.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, composed: true }));
    window.removeEventListener("keydown", listener);
    return verdict;
  }

  function judgeUnder(shadow?: ShadowRoot): (e: Event) => boolean {
    let judge: (e: Event) => boolean = () => false;
    function Probe() {
      judge = useIsOurEvent();
      return null;
    }
    render(shadow ? (
      <InInstance shadow={shadow}>
        <Probe />
      </InInstance>
    ) : (
      <Probe />
    ));
    return (e: Event) => judge(e);
  }

  it("Accepts events in standalone mode", () => {
    const input = document.createElement("input");
    document.body.appendChild(input);
    expect(verdictFor(judgeUnder(), input)).toBe(true);
  });

  it("Accepts events from the editor shadow root", () => {
    const { shadow } = shadowHost();
    const input = document.createElement("input");
    shadow.appendChild(input);
    expect(verdictFor(judgeUnder(shadow), input)).toBe(true);
  });

  it("Ignores events from host inputs", () => {

    const { shadow } = shadowHost();
    const theirs = document.createElement("input");
    document.body.appendChild(theirs);
    expect(verdictFor(judgeUnder(shadow), theirs)).toBe(false);
  });

  it("Ignores events from another editor", () => {
    const mine = shadowHost().shadow;
    const other = shadowHost().shadow;
    const input = document.createElement("input");
    other.appendChild(input);
    expect(verdictFor(judgeUnder(mine), input)).toBe(false);
  });
});

describe("Controller binding", () => {
  it("belongs to one instance, not to the module", () => {
    const first = shadowHost().shadow;
    const second = shadowHost().shadow;
    const slots: ReturnType<typeof useFilloInstance>[] = [];
    function Probe() {
      slots.push(useFilloInstance());
      return null;
    }
    render(
      <>
        <InInstance shadow={first}>
          <Probe />
        </InInstance>
        <InInstance shadow={second}>
          <Probe />
        </InInstance>
      </>,
    );
    expect(slots[0].controller).not.toBe(slots[1].controller);
  });
});
