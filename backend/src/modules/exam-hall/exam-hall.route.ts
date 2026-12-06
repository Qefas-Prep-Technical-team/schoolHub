import { Router } from "express";
import { authenticateToken, requireRoles } from "../../middleware/authMiddleware";
import { authenticateExamSession } from "./exam-session";
import * as hall from "./exam-hall.controller";

/**
 * Exam Hall Mode routes, mounted at /exam-hall WITHOUT the global authenticateToken
 * (docs/EXAM_HALL_MODE.md, Section 7). Each group has its own auth:
 *   - entry endpoints: none (student code + room access code, rate-limited);
 *   - /exams/:examId/*: exam session (device-bound, zero-query);
 *   - /admin/*: normal login + invigilator check in the service;
 *   - /live-for-me: normal login.
 */
const router = Router();

// Student entry
router.post("/identify", hall.identify);
router.get("/session", hall.resumeSession);
router.post("/:examId/enter", hall.enter);
router.get("/:examId/device-change/:requestId", hall.deviceChangeStatus);

// Student exam session
router.get("/exams/:examId/paper-set", authenticateExamSession, hall.paperSet);
router.get("/exams/:examId/attempt", authenticateExamSession, hall.attemptState);
router.post("/exams/:examId/answers/batch", authenticateExamSession, hall.saveAnswersBatch);
router.post("/exams/:examId/papers/:paperId/submit", authenticateExamSession, hall.submitPaper);
router.post("/exams/:examId/submit", authenticateExamSession, hall.submitAttempt);

// Logged-in student (homepage / dashboard prompt)
router.get("/live-for-me", authenticateToken, hall.liveForMe);

// Invigilator (admins of the school, the exam's teacher)
const staff = [authenticateToken, requireRoles("ADMIN", "TEACHER", "SUPER_ADMIN")];
router.patch("/admin/:examId/settings", ...staff, hall.updateSettings);
router.get("/admin/:examId/code", ...staff, hall.codeBoard);
router.post("/admin/:examId/code/reset", ...staff, hall.resetCode);
router.get("/admin/:examId/roster", ...staff, hall.roster);
router.post("/admin/:examId/device-requests/:requestId/approve", ...staff, hall.approveRequest);
router.post("/admin/:examId/device-requests/:requestId/reject", ...staff, hall.rejectRequest);
router.post("/admin/:examId/attempts/:attemptId/submit", ...staff, hall.forceSubmit);
router.post("/admin/:examId/attempts/:attemptId/extend", ...staff, hall.extendAttempt);
router.post("/admin/:examId/extend-all", ...staff, hall.extendAll);

export default router;
