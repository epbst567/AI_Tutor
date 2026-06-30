import { createHash } from "node:crypto";

export function sha256(value: string | Uint8Array) {
  return createHash("sha256").update(value).digest("hex");
}

export function chunkContentHash(content: string, pageNumber: number | null, sectionName: string | null) {
  return sha256(JSON.stringify({ content, pageNumber, sectionName }));
}

