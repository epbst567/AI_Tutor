import type { IngestionReview } from "./review";

function slug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 80) || "document";
}

export function buildCourseStoragePath(institutionId: string, review: IngestionReview, version: number) {
  const extension = review.source.fileType;
  const title = slug(review.document.title);
  const hash = review.source.contentHash.slice(0, 16);
  return `${institutionId}/${review.document.courseId}/${review.document.classification}/${title}/v${version}-${hash}.${extension}`;
}

