import { z } from "zod";

export const documentClassifications = [
  "student_material",
  "practice_questions",
  "answer_key",
  "assessment"
] as const;

export const documentClassificationSchema = z.enum(documentClassifications);
export type DocumentClassification = z.infer<typeof documentClassificationSchema>;

export const fileTypeSchema = z.enum(["pdf", "docx"]);
export type CourseFileType = z.infer<typeof fileTypeSchema>;

export type ExtractedUnit = {
  text: string;
  pageNumber: number | null;
  sectionName: string | null;
};

export type ExtractionResult = {
  units: ExtractedUnit[];
  warnings: string[];
};

