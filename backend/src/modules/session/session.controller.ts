import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import {
  createSessionService,
  getActiveSessionService,
  getSessionsService,
  updateSessionService,
  archiveSessionService,
  deleteSessionService,
} from "./session.service";
import { handleError } from "../../utils/error-handler";
import {
  resolveSchoolId,
  toSchoolUuid,
  validateMemberOrParentSchoolAccess,
} from "../school/services/school-access.service";
import { hasActiveSchoolAccess } from "../../utils/school-access";

/**
 * Resolves `?schoolId=` for session reads and checks the caller belongs to that school
 * (admin, linked teacher/student, or parent of a linked child). Sends the error response
 * and returns null when the request must stop.
 */
const resolveReadableSchoolId = async (req: Request, res: Response): Promise<string | null> => {
  const requested = String(req.query.schoolId || "");
  if (!requested) {
    res.status(400).json({ success: false, message: "schoolId is required" });
    return null;
  }
  const resolved = (await resolveSchoolId(requested)) || requested;
  let allowed = await validateMemberOrParentSchoolAccess(req, requested);
  // req.user carries only an admin's first school; admins of several schools are checked here.
  if (!allowed && req.user?.userType === UserRole.ADMIN) {
    allowed = await hasActiveSchoolAccess({
      userId: req.user.id,
      userType: UserRole.ADMIN,
      schoolId: resolved,
    });
  }
  if (!allowed) {
    res.status(403).json({ success: false, message: "You do not have access to this school" });
    return null;
  }
  return resolved;
};

export const createSession = async (req: Request, res: Response) => {
  try {
    const { schoolId, name, startDate, endDate, isActive, currentTerm, termDates } = req.body;

    if (!req.user || req.user.userType !== UserRole.ADMIN) {
      return res.status(403).json({
        success: false,
        message: "Only admins can create sessions",
      });
    }

    const data = await createSessionService({
      adminId: req.user.id,
      schoolId: await toSchoolUuid(schoolId),
      name,
      startDate,
      endDate,
      isActive,
      currentTerm,
      termDates,
    });

    return res.status(201).json({
      success: true,
      message: "Session created successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "session.createSession");
  }
};

export const getSessions = async (req: Request, res: Response) => {
  try {
    const schoolId = await resolveReadableSchoolId(req, res);
    if (!schoolId) return;

    const data = await getSessionsService(schoolId);

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "session.getSessions");
  }
};

export const getActiveSession = async (req: Request, res: Response) => {
  try {
    const schoolId = await resolveReadableSchoolId(req, res);
    if (!schoolId) return;

    const data = await getActiveSessionService(schoolId);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "session.getActiveSession");
  }
};

export const updateSession = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, startDate, endDate, isActive, currentTerm, termDates } = req.body;

    if (!req.user || req.user.userType !== UserRole.ADMIN) {
      return res.status(403).json({
        success: false,
        message: "Only admins can update sessions",
      });
    }

    const data = await updateSessionService(id as string, req.user.id as string, {
      name,
      startDate,
      endDate,
      isActive,
      currentTerm,
      termDates,
    });

    return res.status(200).json({
      success: true,
      message: "Session updated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "session.updateSession");
  }
};

export const archiveSession = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user || req.user.userType !== UserRole.ADMIN) {
      return res.status(403).json({
        success: false,
        message: "Only admins can archive sessions",
      });
    }

    const data = await archiveSessionService(id as string, req.user.id as string);

    return res.status(200).json({
      success: true,
      message: "Session archived successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "session.archiveSession");
  }
};

export const deleteSession = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user || req.user.userType !== UserRole.ADMIN) {
      return res.status(403).json({
        success: false,
        message: "Only admins can delete sessions",
      });
    }

    await deleteSessionService(id as string, req.user.id as string);

    return res.status(200).json({
      success: true,
      message: "Session deleted successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "session.deleteSession");
  }
};
