import mammoth from "mammoth";
import type { ExtractionResult, ExtractedUnit } from "../types";

const blockPattern = /<(h[1-6]|p|pre|li)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;

function decodeHtml(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"'
  };

  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
      if (code.startsWith("#x")) return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
      if (code.startsWith("#")) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
      return named[code.toLowerCase()] ?? entity;
    })
    .replace(/\u00a0/g, " ")
    .trim();
}

export function parseMammothHtml(html: string): ExtractedUnit[] {
  const units: ExtractedUnit[] = [];
  let sectionName = "Document";

  for (const match of html.matchAll(blockPattern)) {
    const tag = match[1].toLowerCase();
    const text = decodeHtml(match[2]);
    if (!text) continue;

    if (tag.startsWith("h")) {
      sectionName = text.slice(0, 240);
      continue;
    }

    units.push({ text, pageNumber: null, sectionName });
  }

  if (units.length === 0) {
    const fallback = decodeHtml(html);
    if (fallback) units.push({ text: fallback, pageNumber: null, sectionName });
  }

  return units;
}

export async function extractDocx(filePath: string): Promise<ExtractionResult> {
  const result = await mammoth.convertToHtml({ path: filePath }, {
    includeDefaultStyleMap: true,
    styleMap: ["p[style-name='Code'] => pre:fresh"]
  });

  return {
    units: parseMammothHtml(result.value),
    warnings: result.messages.map((message) => `DOCX ${message.type}: ${message.message}`)
  };
}

