

const LOAD_TIMEOUT_MS = 15_000;

const CLEANUP_DELAY_MS = 60_000;

export async function printPdf(
  url: string,
  within?: Document | ShadowRoot | null,
): Promise<boolean> {
  if (typeof document === "undefined") return false;

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "1px";
  frame.style.height = "1px";
  frame.style.opacity = "0";
  frame.style.border = "0";
  frame.style.pointerEvents = "none";

  const remove = () => frame.parentNode?.removeChild(frame);

  try {
    const loaded = new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), LOAD_TIMEOUT_MS);
      frame.onload = () => {
        window.clearTimeout(timer);
        resolve(true);
      };
      frame.onerror = () => {
        window.clearTimeout(timer);
        resolve(false);
      };
    });

    frame.src = url;

    const parent = within instanceof ShadowRoot ? within : document.body;
    parent.appendChild(frame);

    if (!(await loaded)) {
      remove();
      return false;
    }

    const view = frame.contentWindow;
    if (!view) {
      remove();
      return false;
    }

    view.focus();
    view.print();

    window.setTimeout(remove, CLEANUP_DELAY_MS);
    return true;
  } catch {

    remove();
    return false;
  }
}
