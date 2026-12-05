import { z } from "zod";

const emptyToUndefined = (val: unknown) => {
  if (val === "" || val === null) return undefined;
  return val;
};

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional()
);

const optionalNumber = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : undefined;
}, z.number().int().min(1).optional());

const optionalDateString = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}, z.string().optional());

export const createExamSchema = z.object({
  body: z.object({
    title: z
      .string({ message: "Exam title is required" })
      .trim()
      .min(1, "Exam title is required")
      .max(200, "Exam title is too long"),
    description: optionalString,
    scope: z
      .enum(["SCHOOL", "DEPARTMENT", "CLASS", "PERSONAL"])
      .optional()
      .default("SCHOOL"),
    category: z
      .enum(["EXAM", "QUIZ", "CA", "ASSIGNMENT"])
      .optional()
      .default("EXAM"),
    creationMode: z
      .preprocess((val) => {
        if (val === "MANUAL" || val === "AI" || val === "HYBRID") return val;
        return "MANUAL";
      }, z.enum(["MANUAL", "AI", "HYBRID"]))
      .optional()
      .default("MANUAL"),
    mode: z
      .preprocess((val) => {
        if (val === "SINGLE_SUBJECT" || val === "COMBINED") return val;
        if (val === "MULTI_SUBJECT") return "COMBINED";
        return "SINGLE_SUBJECT";
      }, z.enum(["SINGLE_SUBJECT", "COMBINED"]))
      .optional()
      .default("SINGLE_SUBJECT"),
    schoolId: optionalString,
    classId: optionalString,
    sessionId: optionalString,
    subjectId: optionalString,
    teacherId: optionalString,
    term: z.preprocess(
      emptyToUndefined,
      z.enum(["FIRST", "SECOND", "THIRD"]).optional()
    ),
    durationMinutes: optionalNumber,
    aiPrompt: optionalString,
    instructions: optionalString,
    startDate: optionalDateString,
    endDate: optionalDateString,
    resultReleaseAt: optionalDateString,
    allowImmediateResult: z.boolean().optional(),
    allowQuestionReview: z.boolean().optional(),
    departmentIds: z
      .array(z.string().trim())
      .optional()
      .default([]),
  }),
});

export type CreateExamValidatedBody = z.infer<typeof createExamSchema>["body"];

