/**
 * Pure In-Browser Multi-Page PDF 1.4 Generator
 * Produces valid printable PDF documents with zero server or third-party binary overhead.
 */

export interface PdfSection {
  heading: string;
  lines: string[];
}

export interface PdfDocumentSpec {
  title: string;
  subtitle?: string;
  metadata?: Record<string, string>;
  sections: PdfSection[];
}

function sanitizePdfText(input: string): string {
  // PDF Type1 Helvetica supports printable ASCII; normalize INR symbol and punctuation cleanly
  return input
    .replace(/₹/g, "INR ")
    .replace(/—|–/g, "-")
    .replace(/·/g, "|")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLine(text: string, maxChars = 84): string[] {
  const clean = text.trim();
  if (!clean) return [""];
  const words = clean.split(/\s+/);
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) out.push(current);
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) out.push(current);
  return out;
}

export function buildPdfBytes(doc: PdfDocumentSpec): Uint8Array {
  const drawLines: { text: string; size: number; bold?: boolean }[] = [];

  drawLines.push({ text: doc.title, size: 16, bold: true });
  if (doc.subtitle) {
    drawLines.push({ text: doc.subtitle, size: 10 });
  }
  drawLines.push({ text: `Generated: ${new Date().toLocaleString("en-IN")}`, size: 9 });
  drawLines.push({ text: "--------------------------------------------------------------------------------", size: 9 });

  if (doc.metadata) {
    for (const [k, v] of Object.entries(doc.metadata)) {
      for (const wrapped of wrapLine(`${k}: ${v}`, 84)) {
        drawLines.push({ text: wrapped, size: 10 });
      }
    }
    drawLines.push({ text: "", size: 10 });
  }

  for (const sec of doc.sections) {
    drawLines.push({ text: sec.heading.toUpperCase(), size: 11, bold: true });
    for (const line of sec.lines) {
      for (const wrapped of wrapLine(line, 86)) {
        drawLines.push({ text: wrapped, size: 10 });
      }
    }
    drawLines.push({ text: "", size: 10 });
  }

  // Paginate into pages of ~46 lines each
  const linesPerPage = 44;
  const pages: typeof drawLines[] = [];
  for (let i = 0; i < drawLines.length; i += linesPerPage) {
    pages.push(drawLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([{ text: doc.title, size: 14, bold: true }]);

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const pageObjIds: number[] = [];
  let nextId = 5;
  const pageContents: { pageId: number; contentId: number; stream: string }[] = [];

  for (let p = 0; p < pages.length; p++) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageObjIds.push(pageId);

    let y = 760;
    const ops: string[] = ["BT"];
    for (const item of pages[p]) {
      const font = item.bold ? "/F2" : "/F1";
      ops.push(`${font} ${item.size} Tf`);
      ops.push(`1 0 0 1 48 ${y} Tm`);
      ops.push(`(${sanitizePdfText(item.text)}) Tj`);
      y -= item.size + 5;
    }
    ops.push(`/F1 8 Tf 1 0 0 1 48 30 Tm (AgriGuard Precision Agronomy | Page ${p + 1} of ${pages.length}) Tj`);
    ops.push("ET");
    const stream = ops.join("\n");
    pageContents.push({ pageId, contentId, stream });
  }

  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>\nendobj\n`);
  objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
  objects.push("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");

  for (const pc of pageContents) {
    objects.push(
      `${pc.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pc.contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${pc.contentId} 0 obj\n<< /Length ${pc.stream.length} >>\nstream\n${pc.stream}\nendstream\nendobj\n`
    );
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function downloadPdfDocument(doc: PdfDocumentSpec, filename = "agriguard-report.pdf"): void {
  if (typeof window === "undefined") return;
  const bytes = buildPdfBytes(doc);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
