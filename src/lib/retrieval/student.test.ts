import { describe, expect, it, vi } from "vitest";
import type { EmbeddingProvider } from "@/lib/ai/embeddings/types";
import { retrieveStudentChunks, StudentRetrievalError, type StudentRetrievalClient } from "./student";

const identity = {
  institutionId: "10000000-0000-0000-0000-000000000001",
  userId: "11000000-0000-0000-0000-000000000001"
};
const course = {
  courseId: "20000000-0000-0000-0000-000000000001",
  topicId: "21000000-0000-0000-0000-000000000001"
};

function dependencies(data: unknown, error: unknown = null) {
  const embeddings: EmbeddingProvider = {
    provider: "fake",
    model: "fake-512",
    dimensions: 512,
    embedDocuments: vi.fn(),
    embedQuery: vi.fn(async () => ({ vectors: [Array(512).fill(0.5)], totalTokens: 12, estimatedCostUsd: 0.000001 }))
  };
  const client: StudentRetrievalClient = { rpc: vi.fn(async () => ({ data, error })) };
  const usage = { record: vi.fn(async () => undefined) };
  return { embeddings, client, usage, identity };
}

describe("student retrieval", () => {
  it("returns trusted chunk IDs and metadata from filtered RPC", async () => {
    const deps = dependencies([{
      chunk_id: "30000000-0000-0000-0000-000000000001",
      document_id: "31000000-0000-0000-0000-000000000001",
      document_title: "Week 1 Functions",
      content: "A function can return a value with the return statement.",
      page_number: 4,
      section_name: null,
      similarity: 0.88
    }]);
    const result = await retrieveStudentChunks({ ...course, query: "How does return work?" }, deps);
    expect(result.supported).toBe(true);
    if (result.supported) expect(result.chunks[0]).toMatchObject({ documentTitle: "Week 1 Functions", pageNumber: 4 });
    expect(deps.usage.record).toHaveBeenCalledWith(expect.objectContaining({ operation: "retrieval_embedding", userId: identity.userId }));
    expect(deps.client.rpc).toHaveBeenCalledWith("match_student_document_chunks", expect.objectContaining({
      p_course_id: course.courseId,
      p_topic_id: course.topicId,
      p_match_threshold: 0.55,
      p_match_count: 8
    }));
  });

  it("fails closed when released material has no relevant result", async () => {
    const result = await retrieveStudentChunks({ ...course, query: "Unsupported question" }, dependencies([]));
    expect(result).toEqual({ supported: false, chunks: [], reason: "no_released_source" });
  });

  it("returns safe error without leaking database details", async () => {
    const promise = retrieveStudentChunks({ ...course, query: "Search" }, dependencies(null, { message: "secret SQL details" }));
    await expect(promise).rejects.toEqual(new StudentRetrievalError());
    await expect(promise).rejects.not.toThrow("secret SQL details");
  });
});
