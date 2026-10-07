import {
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
} from "react";
import type { EditorController } from "./controller";
import type { FilloAccess } from "./access";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { createPortal } from "react-dom";
import embeddedCss from "@/styles/embedded.css?inline";
import { isDevelopment } from "./dev";
import { useFillo } from "./FilloProvider";
import { PortalContainerProvider } from "./portalContainer";
import { FilloInstanceProvider, useNewInstance } from "./instance";
import { themeProperties, type FilloTheme } from "./theme";

export function FilloRoot({
  children,
  theme,
  locale,
  controller,
  access,
  subjects,
  subjectLabels,
}: {
  children: ReactNode;
  theme?: FilloTheme;

  locale?: string;

  controller: MutableRefObject<EditorController | null>;
  access: FilloAccess;
  subjects?: Record<string, string>;
  subjectLabels?: Record<string, string>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);

  const [shadow, setShadow] = useState<ShadowRoot | null>(null);
  const instance = useNewInstance(shadow, controller, access, subjects, subjectLabels);
  const fillo = useFillo();
  const { assetsBaseUrl } = fillo.config;

  useIsomorphicLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    applyStyles(shadow);

    const container =
      shadow.querySelector("[data-fillo-root]") ?? createContainer(shadow);
    if (assetsBaseUrl) linkFonts(assetsBaseUrl);
    if (isDevelopment()) warnAboutHeight(host);

    setShadow(shadow);
    setMount(container as HTMLElement);
    return () => {
      setShadow(null);
      setMount(null);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      data-fillo-host=""
      lang={locale}

      data-fillo-scheme={theme?.scheme ?? "dark"}
      style={themeProperties(theme) as CSSProperties}
    >
      {mount && instance
        ? createPortal(
            <FilloInstanceProvider value={instance}>
                <PortalContainerProvider value={mount}>
                  {children}
                </PortalContainerProvider>
            </FilloInstanceProvider>,
            mount,
          )
        : null}
    </div>
  );
}

const FLOOR_PX = 480;

function warnAboutHeight(host: HTMLElement): void {
  requestAnimationFrame(() => {
    const parent = host.parentElement;
    if (!parent || host.offsetHeight > FLOOR_PX) return;
    if (parent.clientHeight > host.offsetHeight + 1) return;
    console.warn(
      "[fillo] Editor at minimum height (480px). Set a height on its container.",
    );
  });
}

function createContainer(shadow: ShadowRoot): HTMLElement {
  const container = document.createElement("div");
  container.setAttribute("data-fillo-root", "");
  shadow.appendChild(container);
  return container;
}

let sheet: CSSStyleSheet | null = null;

let borrowed: CSSStyleSheet | null = null;

function borrowedCss(): string {
  if (typeof document === "undefined") return "";
  return [...document.querySelectorAll("style")]
    .map((style) => style.textContent ?? "")
    .filter((css) => css.includes("[data-sonner-toaster]"))
    .join("\n");
}

export function refreshBorrowedStyles(): void {
  const css = borrowedCss();
  if (!css) return;
  if (borrowed) {
    borrowed.replaceSync(css);
    return;
  }
  for (const style of document.querySelectorAll("style[data-fillo-borrowed]")) {
    style.textContent = css;
  }
}

function applyStyles(shadow: ShadowRoot): void {
  registerProperties(embeddedCss);
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(embeddedCss);
    }
    if (!borrowed) {
      borrowed = new CSSStyleSheet();
      borrowed.replaceSync(borrowedCss());
    }
    for (const adopted of [sheet, borrowed]) {
      if (!shadow.adoptedStyleSheets.includes(adopted)) {
        shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, adopted];
      }
    }
    return;
  } catch {

  }
  if (shadow.querySelector("style[data-fillo-style]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-fillo-style", "");
  style.textContent = embeddedCss;
  shadow.appendChild(style);
  const extra = document.createElement("style");
  extra.setAttribute("data-fillo-borrowed", "");
  extra.textContent = borrowedCss();
  shadow.appendChild(extra);
}

const PROPERTY_RULE = /@property\s+--[\w-]+\s*\{[^}]*\}/g;

function registerProperties(css: string): void {
  if (typeof document === "undefined") return;
  if (document.querySelector("style[data-fillo-properties]")) return;
  const rules = css.match(PROPERTY_RULE);
  if (!rules) return;
  const style = document.createElement("style");
  style.setAttribute("data-fillo-properties", "");
  style.textContent = rules.join("\n");
  document.head.appendChild(style);
}

function linkFonts(base: string): void {
  if (typeof document === "undefined") return;
  if (document.querySelector("link[data-fillo-fonts]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `${base}/fonts.css`;
  link.setAttribute("data-fillo-fonts", "");
  link.onerror = () =>
    console.warn(`[fillo] Font stylesheet unavailable at ${link.href}. Check assetsBaseUrl.`);
  document.head.appendChild(link);
}
