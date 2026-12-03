import { Router } from "express";
import { authenticateToken } from "../../middleware/authMiddleware";
import { validateZodRequest } from "../../middleware/validateZodRequest";
import { authRateLimiter } from "../../middleware/rateLimiter";
import {
  updateStudentPreferenceSchema,
  createSchoolVerificationRequestSchema,
  completeSchoolVerificationSchema,
  cancelSchoolVerificationSchema,
  adminListRequestsQuerySchema,
  adminSingleRequestParamSchema,
  adminDenyRequestSchema,
  adminBatchApproveSchema,
  adminApproveByDateSchema,
} from "./schemas/device-verification.schemas";
import {
  createExamDaySchema,
  listExamDaysQuerySchema,
  examDayIdParamSchema,
  examDayDetailsQuerySchema,
  toggleExamDaySchema,
} from "./schemas/exam-day.schemas";
import { updateStudentSchoolDevicePreference } from "./controllers/student-preference.controller";
import {
  createSchoolVerificationRequest,
  getSchoolVerificationStatus,
  completeSchoolVerification,
  cancelSchoolVerificationRequest,
} from "./controllers/school-verification.controller";
import {
  listAdminDeviceVerificationRequests,
  approveSingleDeviceVerification,
  denySingleDeviceVerification,
  batchApproveDeviceVerifications,
  approveDeviceVerificationsByDate,
} from "./controllers/admin-verification.controller";
import {
  getExamDaySetupOptions,
  createExamDaySession,
  listExamDaySessions,
  getExamDaySessionDetails,
  toggleExamDaySession,
  endExamDaySessionEarly,
  getStudentActiveExamDayStatus,
} from "./controllers/exam-day.controller";

const router = Router();

// Student preference toggle (authenticated student)
router.patch(
  "/student/preference",
  authenticateToken,
  validateZodRequest(updateStudentPreferenceSchema),
  updateStudentSchoolDevicePreference
);
router.get(
  "/student/exam-day-status",
  authenticateToken,
  getStudentActiveExamDayStatus
);

// Pre-auth student school-verification lifecycle
router.post(
  "/school/request",
  authRateLimiter,
  validateZodRequest(createSchoolVerificationRequestSchema),
  createSchoolVerificationRequest
);
router.get("/school/status/:requestId", getSchoolVerificationStatus);
router.post(
  "/school/complete",
  authRateLimiter,
  validateZodRequest(completeSchoolVerificationSchema),
  completeSchoolVerification
);
router.post(
  "/school/cancel/:requestId",
  validateZodRequest(cancelSchoolVerificationSchema),
  cancelSchoolVerificationRequest
);

// School Admin management routes (authenticated admin + RBAC inside service)
router.get(
  "/admin/requests",
  authenticateToken,
  validateZodRequest(adminListRequestsQuerySchema),
  listAdminDeviceVerificationRequests
);
router.post(
  "/admin/requests/batch-approve",
  authenticateToken,
  validateZodRequest(adminBatchApproveSchema),
  batchApproveDeviceVerifications
);
router.post(
  "/admin/requests/approve-by-date",
  authenticateToken,
  validateZodRequest(adminApproveByDateSchema),
  approveDeviceVerificationsByDate
);
router.post(
  "/admin/requests/:requestId/approve",
  authenticateToken,
  validateZodRequest(adminSingleRequestParamSchema),
  approveSingleDeviceVerification
);
router.post(
  "/admin/requests/:requestId/deny",
  authenticateToken,
  validateZodRequest(adminDenyRequestSchema),
  denySingleDeviceVerification
);

// School Admin Exam Day Mode routes (time-boxed class/student verification bypass)
router.get(
  "/admin/exam-days/options",
  authenticateToken,
  getExamDaySetupOptions
);
router.get(
  "/admin/exam-days",
  authenticateToken,
  validateZodRequest(listExamDaysQuerySchema),
  listExamDaySessions
);
router.post(
  "/admin/exam-days",
  authenticateToken,
  validateZodRequest(createExamDaySchema),
  createExamDaySession
);
router.get(
  "/admin/exam-days/:examDayId",
  authenticateToken,
  validateZodRequest(examDayDetailsQuerySchema),
  getExamDaySessionDetails
);
router.patch(
  "/admin/exam-days/:examDayId/toggle",
  authenticateToken,
  validateZodRequest(toggleExamDaySchema),
  toggleExamDaySession
);
router.post(
  "/admin/exam-days/:examDayId/end",
  authenticateToken,
  validateZodRequest(examDayIdParamSchema),
  endExamDaySessionEarly
);

export default router;

