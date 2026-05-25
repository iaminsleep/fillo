

let source = "";

export function setPdfWorkerSource(url: string): void {
  source = url;
}

export function pdfWorkerSource(): string {
  return source;
}
