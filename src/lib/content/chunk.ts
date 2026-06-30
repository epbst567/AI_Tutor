import { chunkContentHash } from "./hash";
import type { ExtractedUnit } from "./types";

export type ReviewChunk = {
  ordinal: number;
  content: string;
  pageNumber: number | null;
  sectionName: string | null;
  contentHash: string;
  approved: boolean;
};

export type ChunkingOptions = {
  targetCharacters?: number;
  maxCharacters?: number;
  overlapCharacters?: number;
};

export function normalizeExtractedText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function chooseBoundary(text: string, start: number, target: number, maximum: number) {
  const hardEnd = Math.min(start + maximum, text.length);
  if (hardEnd === text.length) return hardEnd;

  const targetEnd = Math.min(start + target, hardEnd);
  const minimumEnd = Math.min(start + Math.floor(target * 0.65), targetEnd);
  const candidates = ["\n\n", "\n", ". ", "; ", ", ", " "];

  for (const separator of candidates) {
    const position = text.lastIndexOf(separator, hardEnd);
    if (position >= minimumEnd) return position + separator.length;
  }

  return hardEnd;
}

export function chunkExtractedUnits(units: ExtractedUnit[], options: ChunkingOptions = {}): ReviewChunk[] {
  const target = options.targetCharacters ?? 1_600;
  const maximum = options.maxCharacters ?? 2_200;
  const overlap = options.overlapCharacters ?? 180;

  if (target < 200 || maximum < target || overlap < 0 || overlap >= target) {
    throw new Error("Chunking options are invalid");
  }

  const chunks: ReviewChunk[] = [];

  for (const unit of units) {
    const text = normalizeExtractedText(unit.text);
    if (!text) continue;
    let start = 0;

    while (start < text.length) {
      const end = chooseBoundary(text, start, target, maximum);
      const content = text.slice(start, end).trim();
      if (content) {
        chunks.push({
          ordinal: chunks.length,
          content,
          pageNumber: unit.pageNumber,
          sectionName: unit.sectionName,
          contentHash: chunkContentHash(content, unit.pageNumber, unit.sectionName),
          approved: false
        });
      }

      if (end >= text.length) break;
      const nextStart = Math.max(end - overlap, start + 1);
      const nextBreak = text.indexOf(" ", nextStart);
      start = nextBreak >= 0 && nextBreak < end ? nextBreak + 1 : nextStart;
    }
  }

  return chunks;
}

