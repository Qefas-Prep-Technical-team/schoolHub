import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { handleError } from "../../../utils/error-handler";
import {
  getExamDaySetupOptionsService,
  createExamDaySessionService,
  listExamDaySessionsService,
  getExamDaySessionDetailsService,
  toggleExamDaySessionService,
  endExamDaySessionEarlyService,
  findActiveExamDayForStudent,
  CreateExamDayPayload,
} from "../services/exam-day.service";

function isAdminUser(userType?: string): boolean {
  return userType === UserRole.ADMIN || userType === "SUPER_ADMIN";
}

export const getExamDaySetupOptions = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const result = await getExamDaySetupOptionsService(req.user.id);
    return res.status(result.status).json({
      success: result.success,
      ...(result.message ? { message: result.message } : {}),
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.getSetupOptions");
  }
};

export const createExamDaySession = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const payload = req.body as CreateExamDayPayload;
    const result = await createExamDaySessionService(req.user.id, payload);
    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.createSession");
  }
};

export const listExamDaySessions = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const view = (req.query.view as "active" | "upcoming" | "history" | "all") || "all";
    const date = (req.query.date as string) || undefined;
    const search = (req.query.search as string) || undefined;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);

    const result = await listExamDaySessionsService({
      adminId: req.user.id,
      view,
      date,
      search,
      page,
      limit,
    });
    return res.status(result.status).json({
      success: result.success,
      ...(result.message ? { message: result.message } : {}),
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.listSessions");
  }
};

export const getExamDaySessionDetails = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const examDayId = req.params.examDayId as string;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 30);

    const result = await getExamDaySessionDetailsService(
      req.user.id,
      examDayId,
      page,
      limit
    );
    return res.status(result.status).json({
      success: result.success,
      ...(result.message ? { message: result.message } : {}),
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.getSessionDetails");
  }
};

export const toggleExamDaySession = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const examDayId = req.params.examDayId as string;
    const { isEnabled } = req.body as { isEnabled: boolean };

    const result = await toggleExamDaySessionService(
      req.user.id,
      examDayId,
      isEnabled
    );
    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.toggleSession");
  }
};

export const endExamDaySessionEarly = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const examDayId = req.params.examDayId as string;

    const result = await endExamDaySessionEarlyService(req.user.id, examDayId);
    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "examDay.endEarly");
  }
};

export const getStudentActiveExamDayStatus = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || req.user.userType !== UserRole.STUDENT) {
      return res.status(403).json({
        success: false,
        message: "Only student accounts can query student Exam Day status.",
      });
    }

    const activeExamDay = await findActiveExamDayForStudent(req.user.id);
    return res.status(200).json({
      success: true,
      data: {
        active: Boolean(activeExamDay),
        examDay: activeExamDay
          ? {
              id: activeExamDay.id,
              title: activeExamDay.title,
              examDate: activeExamDay.examDate,
              startsAt: activeExamDay.startsAt.toISOString(),
              endsAt: activeExamDay.endsAt.toISOString(),
              schoolName: activeExamDay.schoolName,
              className: activeExamDay.className,
            }
          : null,
      },
    });
  } catch (error) {
    return handleError(res, error, "examDay.getStudentStatus");
  }
};

