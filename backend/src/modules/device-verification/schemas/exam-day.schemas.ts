import { z } from "zod";

export const createExamDaySchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(2, "Exam title must be at least 2 characters")
        .max(120, "Exam title cannot exceed 120 characters"),
      notes: z.string().trim().max(400).optional(),
      examDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Exam date must be in YYYY-MM-DD format"),
      startsAt: z.string().datetime("Start time must be a valid ISO datetime"),
      endsAt: z.string().datetime("End time must be a valid ISO datetime"),
      classIds: z
        .array(z.string().uuid("Each classId must be a valid UUID"))
        .min(1, "Select at least one class for Exam Day")
        .max(50, "Cannot select more than 50 classes in a single Exam Day session"),
      targetScope: z
        .enum(["ALL_CLASS_STUDENTS", "SELECTED_STUDENTS"])
        .default("ALL_CLASS_STUDENTS"),
      studentIds: z
        .array(z.string().uuid("Each studentId must be a valid UUID"))
        .max(500, "Cannot select more than 500 individual students")
        .optional()
        .default([]),
      confirmedWarning: z.literal(true, {
        message: "You must acknowledge the Exam Day security notice before activating.",
      }),
    })
    .superRefine((data, ctx) => {
      const start = new Date(data.startsAt).getTime();
      const end = new Date(data.endsAt).getTime();
      if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
        ctx.addIssue({
          code: "custom",
          path: ["endsAt"],
          message: "Exam end time must be later than start time.",
        });
      }
      const durationMs = end - start;
      const maxDurationMs = 16 * 60 * 60 * 1000; // Max 16 hours per Exam Day session
      if (durationMs > maxDurationMs) {
        ctx.addIssue({
          code: "custom",
          path: ["endsAt"],
          message: "An Exam Day window cannot exceed 16 hours.",
        });
      }
      if (
        data.targetScope === "SELECTED_STUDENTS" &&
        (!data.studentIds || data.studentIds.length === 0)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["studentIds"],
          message: "Select at least one student when targeting specific students.",
        });
      }
    }),
});

export const listExamDaysQuerySchema = z.object({
  query: z.object({
    view: z.enum(["active", "upcoming", "history", "all"]).optional().default("all"),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
      .optional(),
    search: z.string().max(120).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  }),
});

export const examDayIdParamSchema = z.object({
  params: z.object({
    examDayId: z.string().uuid("Valid examDayId is required"),
  }),
});

export const examDayDetailsQuerySchema = z.object({
  params: z.object({
    examDayId: z.string().uuid("Valid examDayId is required"),
  }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  }),
});

export const toggleExamDaySchema = z.object({
  params: z.object({
    examDayId: z.string().uuid("Valid examDayId is required"),
  }),
  body: z.object({
    isEnabled: z.boolean({
      message: "isEnabled boolean is required",
    }),
  }),
});

