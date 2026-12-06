import { Request, Response } from "express";
import {
  canManageExam,
  canViewExamResultsAsStaff,
  canViewStudentExamData,
} from "./exam.permissions";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import {
  deleteExamAttemptService,
  getExamAttemptService,
  getExamAttemptsService,
  getExamResultService,
  getExamReviewDataService,
  getStudentExamAttemptsService,
  saveExamAnswerService,
  startExamAttemptService,
  submitExamAttemptService,
  submitSubjectPaperAttemptService,
} from "./exam-attempt.service";
import { handleError } from "../../utils/error-handler";
import { getHallExam } from "../exam-hall/hall-cache";

/**
 * Supervised exams (Exam Hall Mode) can only be started, answered and submitted through
 * /exam-hall with an exam session; the normal-login endpoints refuse them. Uses the cached
 * exam row, so this adds no query on the hot path.
 */
const rejectIfSupervised = async (req: Request, res: Response): Promise<boolean> => {
  const examId = req.params.id as string;
  const exam = examId ? await getHallExam(examId) : null;
  if (!exam?.requiresAccessCode) return false;
  res.status(403).json({
    success: false,
    code: "EXAM_ACCESS_CODE_REQUIRED",
    message: "This is a supervised exam. Ask your admin or invigilator for the exam's one-time code.",
    hallUrl: `/exam/${examId}`,
  });
  return true;
};

const submitAttemptBodySchema = z
  .object({
    answers: z
      .array(
        z.object({
          subjectPaperId: z.string(),
          questionId: z.string(),
          answer: z.string(),
        }),
      )
      .optional(),
  })
  .optional();

export const startExamAttempt = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only students can start exams",
      });
    }

    if (await rejectIfSupervised(req, res)) return;

    const data = await startExamAttemptService({
      examId: req.params.id as string,
      studentId: req.user.id,
      deviceId: req.body.deviceId,
    });

    return res.status(200).json({
      success: true,
      message: "Exam attempt started successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.startExamAttempt");
  }
};

export const getExamAttempt = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const studentId =
      req.user.userType === UserRole.STUDENT
        ? req.user.id
        : String(req.query.studentId || "");

    if (!studentId && req.user.userType !== UserRole.STUDENT) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    if (!(await canViewStudentExamData(req, req.params.id as string, studentId))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this student's exam",
      });
    }

    const data = await getExamAttemptService({
      examId: req.params.id as string,
      studentId,
      requestingUserRole: req.user.userType,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamAttempt");
  }
};

export const saveExamAnswer = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only students can submit answers",
      });
    }

    if (await rejectIfSupervised(req, res)) return;

    const { subjectPaperId, questionId, answer } = req.body;

    const data = await saveExamAnswerService({
      examId: req.params.id as string,
      studentId: req.user.id,
      subjectPaperId,
      questionId,
      answer,
    });

    return res.status(200).json({
      success: true,
      message: "Answer saved successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.saveExamAnswer");
  }
};

export const submitExamAttempt = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only students can submit exam attempts",
      });
    }

    if (await rejectIfSupervised(req, res)) return;

    const parsedBody = submitAttemptBodySchema.safeParse(req.body);
    const answers = parsedBody.success ? parsedBody.data?.answers : undefined;

    const data = await submitExamAttemptService({
      examId: req.params.id as string,
      studentId: req.user.id,
      answers,
    });

    return res.status(200).json({
      success: true,
      message: "Exam submitted successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.submitExamAttempt");
  }
};

export const getExamResult = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const studentId =
      req.user.userType === UserRole.STUDENT
        ? req.user.id
        : String(req.query.studentId || "");

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    if (!(await canViewStudentExamData(req, req.params.id as string, studentId))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this student's exam",
      });
    }

    const data = await getExamResultService({
      examId: req.params.id as string,
      studentId,
      requestingUserRole: req.user.userType,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamResult");
  }
};

export const getExamReviewData = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const studentId =
      req.user.userType === UserRole.STUDENT
        ? req.user.id
        : String(req.query.studentId || "");

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    if (!(await canViewStudentExamData(req, req.params.id as string, studentId))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this student's exam",
      });
    }

    const data = await getExamReviewDataService({
      examId: req.params.id as string,
      studentId,
      requestingUserRole: req.user.userType,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamReviewData");
  }
};

export const getMyExamAttempts = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only students can view their exam attempts",
      });
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    const data = await getStudentExamAttemptsService(req.user.id, page, limit);

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getMyExamAttempts");
  }
};
export const getExamAttempts = async (req: Request, res: Response) => {
  try {
    if (!(await canViewExamResultsAsStaff(req, req.params.id as string))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view attempts for this exam",
      });
    }

    const data = await getExamAttemptsService({
      examId: req.params.id as string,
      schoolId: (req.user as any)?.schoolId,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamAttempts");
  }
};

export const submitSubjectPaper = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only students can submit subject papers",
      });
    }

    if (await rejectIfSupervised(req, res)) return;

    const data = await submitSubjectPaperAttemptService({
      examId: req.params.id as string,
      studentId: req.user.id,
      subjectPaperId: req.params.paperId as string,
    });

    return res.status(200).json({
      success: true,
      message: "Subject paper submitted successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.submitSubjectPaper");
  }
};

export const deleteExamAttempt = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const studentId = req.params.studentId as string;

    if (!id || !studentId) {
      return res.status(400).json({
        success: false,
        message: "examId and studentId are required",
      });
    }

    const allowed =
      !!req.user &&
      [UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType) &&
      (await canManageExam({
        userId: req.user.id,
        userType: req.user.userType,
        examId: id,
      }));
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage attempts for this exam",
      });
    }

    await deleteExamAttemptService({
      examId: id,
      studentId,
    });

    return res.status(200).json({
      success: true,
      message: "Exam attempt deleted successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "exam.deleteExamAttempt");
  }
};
