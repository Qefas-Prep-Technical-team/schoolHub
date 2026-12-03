import { z } from "zod";

export const updateStudentPreferenceSchema = z.object({
  body: z.object({
    allowSchoolDeviceVerification: z.boolean({
      message: "allowSchoolDeviceVerification boolean is required",
    }),
  }),
});

export const createSchoolVerificationRequestSchema = z.object({
  body: z.object({
    preAuthToken: z.string().min(1, "Verification session token is required"),
    authContext: z.enum(["DEVICE", "TWO_FACTOR"]).optional().default("DEVICE"),
  }),
});

export const completeSchoolVerificationSchema = z.object({
  body: z.object({
    requestId: z.string().uuid("Valid request ID is required"),
    preAuthToken: z.string().min(1, "Verification session token is required"),
  }),
});

export const cancelSchoolVerificationSchema = z.object({
  params: z.object({
    requestId: z.string().uuid("Valid request ID is required"),
  }),
  body: z.object({
    preAuthToken: z.string().min(1, "Verification session token is required"),
  }),
});

export const adminListRequestsQuerySchema = z.object({
  query: z.object({
    view: z.enum(["active", "history", "all"]).optional().default("active"),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
      .optional(),
    status: z
      .enum(["ALL", "PENDING", "APPROVED", "DENIED", "EXPIRED", "CANCELLED"])
      .optional()
      .default("ALL"),
    search: z.string().max(120).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
});

export const adminSingleRequestParamSchema = z.object({
  params: z.object({
    requestId: z.string().uuid("Valid request ID is required"),
  }),
});

export const adminDenyRequestSchema = z.object({
  params: z.object({
    requestId: z.string().uuid("Valid request ID is required"),
  }),
  body: z.object({
    reason: z.string().max(300).optional(),
  }),
});

export const adminBatchApproveSchema = z.object({
  body: z.object({
    requestIds: z
      .array(z.string().uuid("Each requestId must be a valid UUID"))
      .min(1, "Select at least one verification request")
      .max(200, "Cannot batch approve more than 200 requests at once"),
    confirmedWarning: z.literal(true, {
      message: "You must acknowledge the batch approval warning before proceeding.",
    }),
  }),
});

export const adminApproveByDateSchema = z.object({
  body: z.object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
    includeExpiredSameDay: z.boolean().optional().default(false),
    confirmedWarning: z.literal(true, {
      message: "You must acknowledge the batch approval warning before proceeding.",
    }),
  }),
});

