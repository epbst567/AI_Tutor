import { readFile } from "node:fs/promises";
import { VoyageEmbeddingProvider } from "@/lib/ai/providers/voyage";
import { SupabaseServiceUsageRecorder } from "@/lib/ai/usage-service";
import { postgresUuidSchema } from "@/lib/validation/uuid";
import { createIngestionAdminClient } from "./admin-client";
import { chunkContentHash, sha256 } from "./hash";
import { ingestionReviewSchema, type IngestionReview } from "./review";
import { buildCourseStoragePath } from "./storage-path";

const BUCKET = "course-content";

export type CommitIngestionResult = {
  documentId: string;
  version: number;
  status: "published" | "reviewed";
  chunkCount: number;
  embeddingTokens: number;
};

function validateApprovedReview(review: IngestionReview) {
  if (!review.approved) throw new Error("Review must be approved before commit");
  if (review.chunks.some((chunk) => !chunk.approved)) throw new Error("Every chunk must be approved before commit");

  review.chunks.forEach((chunk, index) => {
    if (chunk.ordinal !== index) throw new Error("Review chunk ordinals must be sequential");
    const expectedHash = chunkContentHash(chunk.content, chunk.pageNumber, chunk.sectionName);
    if (chunk.contentHash !== expectedHash) {
      throw new Error(`Chunk ${index} changed after preparation; update its contentHash before approval`);
    }
  });
}

function vectorLiteral(vector: number[]) {
  if (vector.length !== 512 || vector.some((value) => !Number.isFinite(value))) {
    throw new Error("Embedding vector must contain 512 finite values");
  }
  return `[${vector.join(",")}]`;
}

export async function commitApprovedReview(reviewPath: string): Promise<CommitIngestionResult> {
  const rawReview = JSON.parse(await readFile(reviewPath, "utf8")) as unknown;
  const review = ingestionReviewSchema.parse(rawReview);
  validateApprovedReview(review);

  const sourceBytes = await readFile(review.source.absolutePath);
  if (sourceBytes.byteLength !== review.source.byteSize || sha256(sourceBytes) !== review.source.contentHash) {
    throw new Error("Source file changed after review preparation");
  }

  const admin = createIngestionAdminClient();
  const { data: course, error: courseError } = await admin
    .from("courses")
    .select("institution_id")
    .eq("id", review.document.courseId)
    .single();
  if (courseError || !course) throw new Error("Course does not exist or cannot be loaded");

  if (review.document.topicId) {
    const { data: topic, error: topicError } = await admin
      .from("topics")
      .select("course_id")
      .eq("id", review.document.topicId)
      .single();
    if (topicError || topic?.course_id !== review.document.courseId) {
      throw new Error("Topic does not belong to the selected course");
    }
  }

  const { data: latest, error: versionError } = await admin
    .from("documents")
    .select("version")
    .eq("course_id", review.document.courseId)
    .eq("title", review.document.title)
    .eq("classification", review.document.classification)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versionError) throw new Error("Document version could not be determined");

  const version = (latest?.version ?? 0) + 1;
  const storagePath = buildCourseStoragePath(course.institution_id, review, version);
  const embedder = new VoyageEmbeddingProvider();
  const embedding = await embedder.embedDocuments(review.chunks.map((chunk) => chunk.content));
  const usageRecorder = new SupabaseServiceUsageRecorder(admin);
  await usageRecorder.record({
    institutionId: course.institution_id,
    userId: null,
    operation: "content_embedding",
    provider: embedder.provider,
    model: embedder.model,
    inputTokens: embedding.totalTokens,
    outputTokens: 0,
    estimatedCostUsd: embedding.estimatedCostUsd
  });

  const contentType = review.source.fileType === "pdf"
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(storagePath, sourceBytes, {
    contentType,
    upsert: false
  });
  if (uploadError) throw new Error("Source file could not be uploaded");

  let documentId: string | null = null;

  try {
    const { data: document, error: documentError } = await admin.from("documents").insert({
      institution_id: course.institution_id,
      course_id: review.document.courseId,
      topic_id: review.document.topicId,
      title: review.document.title,
      file_path: storagePath,
      file_type: review.source.fileType,
      classification: review.document.classification,
      version,
      status: "draft",
      content_hash: review.source.contentHash
    }).select("id").single();
    if (documentError || !document) throw new Error("Document record could not be created");
    documentId = document.id;

    const chunkRows = review.chunks.map((chunk, index) => ({
      institution_id: course.institution_id,
      document_id: document.id,
      content: chunk.content,
      embedding: vectorLiteral(embedding.vectors[index]),
      page_number: chunk.pageNumber,
      section_name: chunk.sectionName,
      content_hash: chunk.contentHash,
      is_active: true
    }));

    for (let start = 0; start < chunkRows.length; start += 100) {
      const { error } = await admin.from("document_chunks").insert(chunkRows.slice(start, start + 100));
      if (error) throw new Error("Document chunks could not be stored");
    }

    const { error: activationError } = await admin.rpc("activate_document_version", {
      p_document_id: document.id,
      p_publish: review.document.publishAfterCommit
    });
    if (activationError) throw new Error("Document version could not be activated");
  } catch (error) {
    if (documentId) {
      await admin.from("documents").update({ status: "failed" }).eq("id", documentId);
    } else {
      await admin.storage.from(BUCKET).remove([storagePath]);
    }
    throw error;
  }

  const status = review.document.publishAfterCommit ? "published" : "reviewed";
  return {
    documentId: postgresUuidSchema.parse(documentId),
    version,
    status,
    chunkCount: review.chunks.length,
    embeddingTokens: embedding.totalTokens
  };
}
