import { Router } from "express";
import { authenticateToken } from "../../middleware/authMiddleware";
import { validateZodRequest } from "../../middleware/validateZodRequest";
import { requireFeatureAccess } from "../subscription-checkers";
import { createExamSchema } from "./schemas/exam-create.schemas";
import {
  addAIQuestionsToPaper,
  addManualQuestionsToPaper,
  createExam,
  createSubjectPaper,
  getExamById,
  getExamPapers,
  getSubjectPaperById,
  getExams,
  publishExam,
  publishSubjectPaper,
  updateQuestion,
  deleteQuestion,
  validateExam,
  validateSubjectPaper,
  updateExam,
  reorderQuestions,
  unpublishExam,
  unpublishSubjectPaper,
  deleteExam,
  getSubjectPapers,
  linkSubjectPaperToExam,
  deleteSubjectPaper,
  unlinkSubjectPaper,
  updateSubjectPaper,
} from "./exam.controller";
import {
  deleteExamAttempt,
  getExamAttempt,
  getExamAttempts,
  getMyExamAttempts,
  getExamResult,
  getExamReviewData,
  saveExamAnswer,
  startExamAttempt,
  submitExamAttempt,
  submitSubjectPaper,
} from "./exam-attempt.controller";
import {
  generateExamQuestions,
  parseRawExamText,
  cleanupReadingPassage,
  reviewQuestions,
} from "./exam-ai.controller";
import {
  getManualReviewQueue,
  markSubjectiveAnswer,
} from "./exam-review.controller";
import {
  getClassExamAnalytics,
  getDepartmentExamAnalytics,
  getExamRanking,
  getSessionExamAnalytics,
  getMyGlobalStats,
} from "./exam-analytics.controller";

const router = Router();

router.post("/ai/parse-text", authenticateToken, requireFeatureAccess("aiInsights"), parseRawExamText);
router.post("/ai/cleanup-passage", authenticateToken, requireFeatureAccess("aiInsights"), cleanupReadingPassage);
router.post("/ai/review-questions", authenticateToken, requireFeatureAccess("aiInsights"), reviewQuestions);
router.post("/ai/generate", authenticateToken, requireFeatureAccess("aiInsights"), generateExamQuestions);

router.get("/review/queue", authenticateToken, getManualReviewQueue);
router.patch("/review/answers/:answerId", authenticateToken, markSubjectiveAnswer);

router.get("/papers/all", authenticateToken, getSubjectPapers);
router.post("/papers", authenticateToken, createSubjectPaper);
router.get("/papers/:paperId", authenticateToken, getSubjectPaperById);
router.delete("/papers/:paperId", authenticateToken, deleteSubjectPaper);
router.patch("/papers/:paperId", authenticateToken, updateSubjectPaper);
router.patch("/papers/:paperId/link", authenticateToken, linkSubjectPaperToExam);
router.patch("/papers/:paperId/unlink", authenticateToken, unlinkSubjectPaper);
router.post("/papers/:paperId/publish", authenticateToken, publishSubjectPaper);
router.post("/papers/:paperId/unpublish", authenticateToken, unpublishSubjectPaper);
router.post("/papers/:paperId/validate", authenticateToken, validateSubjectPaper);

// --- Static /my/* routes MUST come before /:id wildcard ---
router.get("/my/stats", authenticateToken, getMyGlobalStats);
router.get("/my/attempts", authenticateToken, getMyExamAttempts);

// --- Static /analytics/* routes MUST come before /:id wildcard ---
router.get("/analytics/session", authenticateToken, getSessionExamAnalytics);

// --- Wildcard /:id routes ---
router.get("/", authenticateToken, getExams);
router.get("/:id", authenticateToken, getExamById);
router.patch("/:id", authenticateToken, updateExam);
router.post("/", authenticateToken, validateZodRequest(createExamSchema), createExam);
router.post("/:id/papers", authenticateToken, createSubjectPaper);
router.get("/:id/papers", authenticateToken, getExamPapers);
router.get("/:id/papers/:paperId", authenticateToken, getSubjectPaperById);

router.post("/:id/papers/:paperId/questions/manual", authenticateToken, addManualQuestionsToPaper);
router.post("/:id/papers/:paperId/questions/ai", authenticateToken, addAIQuestionsToPaper);
router.patch("/questions/:questionId", authenticateToken, updateQuestion);
router.patch("/:id/papers/:paperId/questions/reorder", authenticateToken, reorderQuestions);
router.delete("/questions/:questionId", authenticateToken, deleteQuestion);

router.post("/:id/papers/:paperId/validate", authenticateToken, validateSubjectPaper);
router.post("/:id/papers/:paperId/publish", authenticateToken, publishSubjectPaper);

router.post("/:id/validate", authenticateToken, validateExam);
router.post("/:id/publish", authenticateToken, publishExam);
router.post("/:id/unpublish", authenticateToken, unpublishExam);
router.delete("/:id", authenticateToken, deleteExam);

router.post("/:id/papers/:paperId/unpublish", authenticateToken, unpublishSubjectPaper);
router.delete("/:id/papers/:paperId", authenticateToken, deleteSubjectPaper);

router.post("/:id/start", authenticateToken, startExamAttempt);
router.get("/:id/attempt", authenticateToken, getExamAttempt);
router.get("/:id/attempts", authenticateToken, getExamAttempts);
router.delete("/:id/attempts/:studentId", authenticateToken, deleteExamAttempt);
router.post("/:id/answers", authenticateToken, saveExamAnswer);
router.post("/:id/papers/:paperId/submit", authenticateToken, submitSubjectPaper);
router.post("/:id/submit", authenticateToken, submitExamAttempt);
router.get("/:id/review", authenticateToken, getExamReviewData);
router.get("/:id/result", authenticateToken, getExamResult);

router.get("/:id/ranking", authenticateToken, getExamRanking);
router.get("/:id/analytics/class", authenticateToken, getClassExamAnalytics);
router.get("/:id/analytics/department", authenticateToken, getDepartmentExamAnalytics);

export default router;
