"use client";

export interface ClientOcrProgress {
  stage: "loading" | "recognizing" | "pdf" | "done";
  progress: number; // 0..100
  message: string;
}

/**
 * Runs Tesseract.js WASM OCR directly in the browser for offline-capable
 * pesticide label & Soil Health Card text extraction.
 */
export async function extractTextWithTesseract(
  imageSrc: string,
  lang = "eng",
  onProgress?: (p: ClientOcrProgress) => void
): Promise<string> {
  if (typeof window === "undefined") return "";
  onProgress?.({ stage: "loading", progress: 10, message: "Initializing offline OCR engine…" });

  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(imageSrc, lang, {
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.({
          stage: "recognizing",
          progress: Math.max(15, Math.min(95, Math.round(15 + m.progress * 80))),
          message: `Reading text offline (${Math.round(m.progress * 100)}%)…`,
        });
      }
    },
  });

  onProgress?.({ stage: "done", progress: 100, message: "Offline OCR complete" });
  return (result?.data?.text || "").trim();
}

/**
 * Extracts text from a Soil Health Card or agrochemical PDF locally in the browser.
 * If the PDF is a scanned image with minimal selectable text, also returns page 1 as a PNG data URL
 * so Tesseract.js can OCR it.
 */
export async function extractTextFromPdf(
  file: File,
  onProgress?: (p: ClientOcrProgress) => void
): Promise<{ text: string; previewImage?: string }> {
  if (typeof window === "undefined") return { text: "" };
  onProgress?.({ stage: "pdf", progress: 15, message: "Loading PDF parser…" });

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const maxPages = Math.min(pdf.numPages, 8);
  const chunks: string[] = [];
  let previewImage: string | undefined;

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    onProgress?.({
      stage: "pdf",
      progress: Math.round(20 + (pageNum / maxPages) * 65),
      message: `Reading PDF page ${pageNum} of ${maxPages}…`,
    });
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
    if (pageText) chunks.push(pageText);

    if (pageNum === 1) {
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        previewImage = canvas.toDataURL("image/png");
      }
    }
  }

  onProgress?.({ stage: "done", progress: 100, message: "PDF extraction complete" });
  return { text: chunks.join("\n").trim(), previewImage };
}
