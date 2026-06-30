import { describe, expect, it } from "vitest";
import { chunkExtractedUnits, normalizeExtractedText } from "./chunk";
import { chunkContentHash } from "./hash";

describe("content chunking", () => {
  it("normalizes extraction noise without flattening paragraphs", () => {
    expect(normalizeExtractedText(" First   line \r\n\r\n\r\n Second\tline ")).toBe("First line\n\nSecond line");
  });

  it("preserves page metadata and produces bounded chunks", () => {
    const text = Array.from({ length: 120 }, (_, index) => `Sentence ${index} explains a Python concept.`).join(" ");
    const chunks = chunkExtractedUnits([{ text, pageNumber: 7, sectionName: null }], {
      targetCharacters: 500,
      maxCharacters: 650,
      overlapCharacters: 80
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.pageNumber === 7 && chunk.sectionName === null)).toBe(true);
    expect(chunks.every((chunk) => chunk.content.length <= 650)).toBe(true);
    expect(chunks.map((chunk) => chunk.ordinal)).toEqual(chunks.map((_, index) => index));
    expect(chunks[0].contentHash).toBe(chunkContentHash(chunks[0].content, 7, null));
  });

  it("rejects settings that can create unsafe chunk loops", () => {
    expect(() => chunkExtractedUnits([], { targetCharacters: 200, maxCharacters: 300, overlapCharacters: 200 })).toThrow();
  });
});

