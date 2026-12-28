import { z } from "zod";

export const RESUME_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
} as const;

export const uploadUrlSchema = z.strictObject({
  fileName: z.string().trim().min(1).max(160).regex(/\.(pdf|docx)$/i, "Choose a PDF or DOCX file."),
  contentType: z.enum(Object.keys(RESUME_TYPES) as [keyof typeof RESUME_TYPES, ...(keyof typeof RESUME_TYPES)[]], "Choose a PDF or DOCX file."),
  size: z.number().int().positive(),
});

export const suggestionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("accept") }),
  z.strictObject({ action: z.literal("reject") }),
  z.strictObject({ action: z.literal("edit"), text: z.string().trim().min(3, "Write the line you want to use.").max(600, "Use 600 characters or fewer.") }),
]);

export const answerSchema = z.strictObject({
  versionId: z.string().regex(/^[0-9a-f]{24}$/),
  missingId: z.string().min(1).max(40),
  answer: z.string().trim().min(3, "Tell us one real detail.").max(400, "Use 400 characters or fewer."),
});

export const tailorSchema = z.strictObject({ role: z.string().trim().min(2).max(60), key: z.uuid() });
