import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chunkContentHash } from "./hash";
import { finalizeIngestionReview, prepareIngestionReview } from "./review";

const hash = "a".repeat(64);

describe("ingestion review finalization", () => {
  it("requires every chunk approval and refreshes edited content hashes", () => {
    const review = {
      schemaVersion: 1,
      preparedAt: new Date().toISOString(),
      approved: false,
      source: { absolutePath: "C:/course/functions.pdf", fileName: "functions.pdf", fileType: "pdf", byteSize: 20, contentHash: hash },
      document: {
        courseId: "20000000-0000-0000-0000-000000000001",
        topicId: null,
        title: "Functions",
        classification: "student_material",
        publishAfterCommit: true
      },
      warnings: [],
      chunks: [{ ordinal: 0, content: "Edited and reviewed text", pageNumber: 1, sectionName: null, contentHash: hash, approved: true }]
    };

    const finalized = finalizeIngestionReview(review);
    expect(finalized.approved).toBe(true);
    expect(finalized.chunks[0].contentHash).toBe(chunkContentHash("Edited and reviewed text", 1, null));
  });

  it("fails closed when one chunk remains unapproved", () => {
    const review = {
      schemaVersion: 1,
      preparedAt: new Date().toISOString(),
      approved: false,
      source: { absolutePath: "C:/course/functions.pdf", fileName: "functions.pdf", fileType: "pdf", byteSize: 20, contentHash: hash },
      document: {
        courseId: "20000000-0000-0000-0000-000000000001",
        topicId: null,
        title: "Functions",
        classification: "student_material",
        publishAfterCommit: true
      },
      warnings: [],
      chunks: [{ ordinal: 0, content: "Needs review", pageNumber: 1, sectionName: null, contentHash: hash, approved: false }]
    };
    expect(() => finalizeIngestionReview(review)).toThrow("every reviewed chunk");
  });

  it("prepares real DOCX content and prevents answer-key publication", async () => {
    const filePath = join(process.cwd(), "node_modules/mammoth/test/test-data/single-paragraph.docx");
    const review = await prepareIngestionReview({
      filePath,
      courseId: "20000000-0000-0000-0000-000000000001",
      topicId: null,
      title: "Instructor answer key",
      classification: "answer_key",
      publishAfterCommit: true
    });
    expect(review.chunks.length).toBeGreaterThan(0);
    expect(review.document.publishAfterCommit).toBe(false);
    expect(review.warnings.some((warning) => warning.includes("instructor-only"))).toBe(true);
  });
});
