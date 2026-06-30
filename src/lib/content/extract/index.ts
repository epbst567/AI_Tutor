import { extname } from "node:path";
import { extractDocx } from "./docx";
import { extractPdf } from "./pdf";
import type { CourseFileType, ExtractionResult } from "../types";

export function fileTypeFromPath(filePath: string): CourseFileType {
  const extension = extname(filePath).toLowerCase();
  if (extension === ".pdf") return "pdf";
  if (extension === ".docx") return "docx";
  throw new Error("Only PDF and DOCX files are supported");
}

export async function extractCourseFile(filePath: string, fileType = fileTypeFromPath(filePath)): Promise<ExtractionResult> {
  return fileType === "pdf" ? extractPdf(filePath) : extractDocx(filePath);
}
