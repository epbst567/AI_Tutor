import { readFile, stat } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { z } from "zod";
import { postgresUuidSchema } from "@/lib/validation/uuid";
import { chunkExtractedUnits } from "./chunk";
import { extractCourseFile, fileTypeFromPath } from "./extract";
import { chunkContentHash, sha256 } from "./hash";
import { documentClassificationSchema, fileTypeSchema } from "./types";

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const reviewChunkSchema = z.object({
  ordinal: z.number().int().min(0),
  content: z.string().trim().min(1).max(10_000),
  pageNumber: z.number().int().positive().nullable(),
  sectionName: z.string().trim().min(1).max(240).nullable(),
  contentHash: hashSchema,
  approved: z.boolean()
}).strict();

export const ingestionReviewSchema = z.object({
  schemaVersion: z.literal(1),
  preparedAt: z.string().datetime(),
  approved: z.boolean(),
  source: z.object({
    absolutePath: z.string().min(1),
    fileName: z.string().min(1).max(255),
    fileType: fileTypeSchema,
    byteSize: z.number().int().positive().max(26_214_400),
    contentHash: hashSchema
  }).strict(),
  document: z.object({
    courseId: postgresUuidSchema,
    topicId: postgresUuidSchema.nullable(),
    title: z.string().trim().min(1).max(240),
    classification: documentClassificationSchema,
    publishAfterCommit: z.boolean()
  }).strict(),
  warnings: z.array(z.string().max(1_000)),
  chunks: z.array(reviewChunkSchema).min(1).max(10_000)
}).strict();

export type IngestionReview = z.infer<typeof ingestionReviewSchema>;

export type PrepareIngestionReviewInput = {
  filePath: string;
  courseId: string;
  topicId: string | null;
  title: string;
  classification: string;
  publishAfterCommit: boolean;
};

export function finalizeIngestionReview(value: unknown): IngestionReview {
  const review = ingestionReviewSchema.parse(value);
  if (review.chunks.some((chunk) => !chunk.approved)) {
    throw new Error("Mark every reviewed chunk approved before finalizing the review");
  }

  return {
    ...review,
    approved: true,
    chunks: review.chunks.map((chunk) => ({
      ...chunk,
      contentHash: chunkContentHash(chunk.content, chunk.pageNumber, chunk.sectionName)
    }))
  };
}

export async function prepareIngestionReview(input: PrepareIngestionReviewInput): Promise<IngestionReview> {
  const absolutePath = resolve(input.filePath);
  const fileType = fileTypeFromPath(absolutePath);
  const classification = documentClassificationSchema.parse(input.classification);
  const courseId = postgresUuidSchema.parse(input.courseId);
  const topicId = postgresUuidSchema.nullable().parse(input.topicId);
  const title = z.string().trim().min(1).max(240).parse(input.title);
  const fileStats = await stat(absolutePath);

  if (!fileStats.isFile()) throw new Error("Ingestion source must be a file");
  if (fileStats.size === 0) throw new Error("Ingestion source is empty");
  if (fileStats.size > 26_214_400) throw new Error("Ingestion source exceeds the 25 MiB pilot limit");

  const bytes = await readFile(absolutePath);
  const extraction = await extractCourseFile(absolutePath, fileType);
  const extractedCharacters = extraction.units.reduce((total, unit) => total + unit.text.length, 0);
  if (extractedCharacters > 10_000_000) throw new Error("Extracted content exceeds the pilot review limit");
  const chunks = chunkExtractedUnits(extraction.units);
  if (chunks.length === 0) throw new Error("No extractable content was found; OCR is not available in the pilot");

  const canPublish = classification === "student_material" || classification === "practice_questions";
  const warnings = [...extraction.warnings];
  if (input.publishAfterCommit && !canPublish) {
    warnings.push(`${classification} cannot be published to students and will remain instructor-only`);
  }

  return ingestionReviewSchema.parse({
    schemaVersion: 1,
    preparedAt: new Date().toISOString(),
    approved: false,
    source: {
      absolutePath,
      fileName: basename(absolutePath),
      fileType,
      byteSize: fileStats.size,
      contentHash: sha256(bytes)
    },
    document: {
      courseId,
      topicId,
      title,
      classification,
      publishAfterCommit: input.publishAfterCommit && canPublish
    },
    warnings,
    chunks
  });
}
