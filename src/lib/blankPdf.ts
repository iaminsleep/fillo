
export const A4 = { width: 595, height: 842 } as const;

export function blankPdf(pages = 1, size: { width: number; height: number } = A4): Uint8Array {
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
  ];

  const kids: string[] = [];
  for (let i = 0; i < pages; i += 1) {
    const pageNo = 3 + i * 2;
    kids.push(`${pageNo} 0 R`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size.width} ${size.height}] ` +
        `/Contents ${pageNo + 1} 0 R /Resources << >> >>`,
    );

    objects.push("<< /Length 0 >>\nstream\n\nendstream");
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const at of offsets) pdf += `${String(at).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

export function blankPdfFile(name: string, pages = 1): File {
  return new File([blankPdf(pages)], `${name}.pdf`, { type: "application/pdf" });
}
