import { z } from "zod";

export const ungraduateStudentSchema = z.object({
  params: z.object({
    id: z.string().uuid("Valid student ID is required"),
  }),
  body: z.object({
    classId: z
      .string()
      .uuid("Valid class ID is required")
      .optional()
      .nullable()
      .or(z.literal("")),
    reason: z
      .string()
      .trim()
      .max(400, "Reason cannot exceed 400 characters")
      .optional(),
  }),
});

