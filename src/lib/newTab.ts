

export interface PendingTab {

  readonly blocked: boolean;

  show(url: string): void;

  cancel(): void;
}

export function openPendingTab(title: string): PendingTab {
  const tab = window.open("", "_blank");
  if (!tab) {
    return { blocked: true, show: () => {}, cancel: () => {} };
  }
  try {

    tab.document.write(`<title>${title}</title>`);
  } catch {

  }
  return {
    blocked: false,
    show: (url: string) => {
      tab.location.href = url;
    },
    cancel: () => tab.close(),
  };
}
