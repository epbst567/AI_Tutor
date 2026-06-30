import { describe, expect, it } from "vitest";
import type { IngestionReview } from "./review";
import { buildCourseStoragePath } from "./storage-path";

describe("course storage paths", () => {
  it("separates classifications and avoids raw titles", () => {
    const review = {
      source: { fileType: "pdf", contentHash: "a".repeat(64) },
      document: {
        courseId: "20000000-0000-0000-0000-000000000001",
        classification: "answer_key",
        title: "Week 1: Answers / Private"
      }
    } as IngestionReview;
    const path = buildCourseStoragePath("10000000-0000-0000-0000-000000000001", review, 3);
    expect(path).toContain("/answer_key/");
    expect(path).toContain("/week-1-answers-private/v3-");
    expect(path).not.toContain(":");
  });
});

