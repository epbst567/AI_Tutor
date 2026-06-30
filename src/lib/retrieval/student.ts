import { z } from "zod";
import type { EmbeddingProvider } from "@/lib/ai/embeddings/types";
import type { AIUsageRecorder } from "@/lib/ai/usage";
import { postgresUuidSchema } from "@/lib/validation/uuid";

const retrievalInputSchema = z.object({
  courseId: postgresUuidSchema,
  topicId: postgresUuidSchema.nullable(),
  query: z.string().trim().min(2).max(4_000),
  threshold: z.number().min(0).max(1).default(0.55),
  matchCount: z.number().int().min(1).max(20).default(8)
});

const retrievalIdentitySchema = z.object({
  institutionId: postgresUuidSchema,
  userId: postgresUuidSchema
}).strict();

const retrievedChunkSchema = z.object({
  chunk_id: postgresUuidSchema,
  document_id: postgresUuidSchema,
  document_title: z.string().min(1).max(240),
  content: z.string().min(1),
  page_number: z.number().int().positive().nullable(),
  section_name: z.string().nullable(),
  similarity: z.number()
}).strict();

type RpcResult = PromiseLike<{ data: unknown; error: unknown }>;

export interface StudentRetrievalClient {
  rpc(name: string, args: Record<string, unknown>): RpcResult;
}

export type StudentRetrievalInput = z.input<typeof retrievalInputSchema>;
export type RetrievedStudentChunk = {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  pageNumber: number | null;
  sectionName: string | null;
  similarity: number;
};

export type StudentRetrievalResult =
  | { supported: false; chunks: []; reason: "no_released_source" }
  | { supported: true; chunks: RetrievedStudentChunk[] };

export class StudentRetrievalError extends Error {
  constructor() {
    super("Course material could not be searched");
    this.name = "StudentRetrievalError";
  }
}

export async function retrieveStudentChunks(
  input: StudentRetrievalInput,
  dependencies: {
    client: StudentRetrievalClient;
    embeddings: EmbeddingProvider;
    usage: AIUsageRecorder;
    identity: z.input<typeof retrievalIdentitySchema>;
  }
): Promise<StudentRetrievalResult> {
  const parsed = retrievalInputSchema.parse(input);
  const identity = retrievalIdentitySchema.parse(dependencies.identity);
  const embedding = await dependencies.embeddings.embedQuery(parsed.query);
  const queryVector = embedding.vectors[0];
  if (!queryVector || queryVector.length !== 512) throw new StudentRetrievalError();

  await dependencies.usage.record({
    institutionId: identity.institutionId,
    userId: identity.userId,
    operation: "retrieval_embedding",
    provider: dependencies.embeddings.provider,
    model: dependencies.embeddings.model,
    inputTokens: embedding.totalTokens,
    outputTokens: 0,
    estimatedCostUsd: embedding.estimatedCostUsd
  });

  const { data, error } = await dependencies.client.rpc("match_student_document_chunks", {
    p_course_id: parsed.courseId,
    p_topic_id: parsed.topicId,
    p_query_embedding: queryVector,
    p_match_threshold: parsed.threshold,
    p_match_count: parsed.matchCount
  });

  if (error) throw new StudentRetrievalError();
  const rows = z.array(retrievedChunkSchema).parse(data ?? []);
  if (rows.length === 0) return { supported: false, chunks: [], reason: "no_released_source" };

  return {
    supported: true,
    chunks: rows.map((row) => ({
      chunkId: row.chunk_id,
      documentId: row.document_id,
      documentTitle: row.document_title,
      content: row.content,
      pageNumber: row.page_number,
      sectionName: row.section_name,
      similarity: row.similarity
    }))
  };
}
