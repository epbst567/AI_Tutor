import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { config as loadEnv } from "dotenv";
import { commitApprovedReview } from "@/lib/content/commit";
import { finalizeIngestionReview, prepareIngestionReview } from "@/lib/content/review";

loadEnv({ path: resolve(process.cwd(), ".env.local"), quiet: true });

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: "string" },
    review: { type: "string" },
    out: { type: "string" },
    "course-id": { type: "string" },
    "topic-id": { type: "string" },
    title: { type: "string" },
    classification: { type: "string" },
    publish: { type: "boolean", default: false }
  }
});

function required(name: keyof typeof values) {
  const value = values[name];
  if (typeof value !== "string" || !value.trim()) throw new Error(`--${name} is required`);
  return value;
}

async function prepare() {
  const filePath = required("file");
  const review = await prepareIngestionReview({
    filePath,
    courseId: required("course-id"),
    topicId: values["topic-id"] ?? null,
    title: required("title"),
    classification: required("classification"),
    publishAfterCommit: values.publish
  });
  const defaultName = `${basename(filePath).replace(/\.[^.]+$/, "")}.review.json`;
  const outputPath = resolve(values.out ?? `ingestion-reviews/${defaultName}`);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(review, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  process.stdout.write(`Review created: ${outputPath}\nChunks: ${review.chunks.length}\nWarnings: ${review.warnings.length}\nReview every chunk, correct content if needed, and set each chunk approved to true.\nThen run the approve command before commit.\n`);
}

async function commit() {
  const reviewPath = resolve(required("review"));
  JSON.parse(await readFile(reviewPath, "utf8"));
  const result = await commitApprovedReview(reviewPath);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

async function approve() {
  const reviewPath = resolve(required("review"));
  const review = finalizeIngestionReview(JSON.parse(await readFile(reviewPath, "utf8")));
  await writeFile(reviewPath, `${JSON.stringify(review, null, 2)}\n`, "utf8");
  process.stdout.write(`Review finalized: ${reviewPath}\nChunks approved: ${review.chunks.length}\n`);
}

async function main() {
  const command = positionals[0];
  if (command === "prepare") return prepare();
  if (command === "approve") return approve();
  if (command === "commit") return commit();
  throw new Error("Use `npm run ingest -- prepare ...`, `approve --review <file>`, or `commit --review <file>`");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown ingestion error";
  process.stderr.write(`Ingestion failed: ${message}\n`);
  process.exitCode = 1;
});
