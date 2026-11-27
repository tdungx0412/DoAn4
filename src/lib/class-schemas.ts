import * as z from "zod";
import { CODE_LENGTH, normalizeCode } from "@/lib/class-code";

// Trường để trống hoặc vắng mặt trong form (null) đều coi là "không có".
const emptyToUndefined = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v;

export const ClassSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Tên lớp phải có ít nhất 2 ký tự." })
    .max(100, { error: "Tên lớp tối đa 100 ký tự." }),
  schoolYear: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(20, { error: "Năm học tối đa 20 ký tự." })
      .optional(),
  ),
  subjectId: z.preprocess(emptyToUndefined, z.string().trim().max(40).optional()),
  autoApprove: z.boolean(),
  joinEnabled: z.boolean(),
});

export const JoinClassSchema = z.object({
  code: z
    .string()
    .transform(normalizeCode)
    .pipe(z.string().length(CODE_LENGTH, { error: `Mã lớp gồm ${CODE_LENGTH} ký tự.` })),
});

export type ClassFormState =
  | {
      errors?: { name?: string[]; schoolYear?: string[]; subjectId?: string[]; code?: string[] };
      message?: string;
      ok?: boolean;
      values?: { name?: string; schoolYear?: string; subjectId?: string; code?: string };
    }
  | undefined;
