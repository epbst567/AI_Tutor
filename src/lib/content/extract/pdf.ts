import { readFile } from "node:fs/promises";
import type { ExtractionResult } from "../types";

type PdfTextItem = {
  str?: string;
  hasEOL?: boolean;
};

export async function extractPdf(filePath: string): Promise<ExtractionResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const bytes = new Uint8Array(await readFile(filePath));
  const loadingTask = pdfjs.getDocument({ data: bytes, useSystemFonts: true });
  const document = await loadingTask.promise;
  const units: ExtractionResult["units"] = [];
  const warnings: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const text = (textContent.items as PdfTextItem[])
        .map((item) => `${item.str ?? ""}${item.hasEOL ? "\n" : " "}`)
        .join("")
        .trim();

      if (text) units.push({ text, pageNumber, sectionName: null });
      else warnings.push(`PDF page ${pageNumber} contains no extractable text`);
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  return { units, warnings };
}
