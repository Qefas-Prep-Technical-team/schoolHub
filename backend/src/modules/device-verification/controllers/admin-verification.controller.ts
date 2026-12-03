import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { handleError } from "../../../utils/error-handler";
import {
  listAdminDeviceVerificationRequestsService,
  approveSingleDeviceVerificationService,
  denySingleDeviceVerificationService,
  batchApproveDeviceVerificationsService,
  approveDeviceVerificationsByDateService,
} from "../services/admin-verification.service";

function isAdminUser(userType?: string): boolean {
  return userType === UserRole.ADMIN || userType === "SUPER_ADMIN";
}

export const listAdminDeviceVerificationRequests = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }

    const view = (req.query.view as "active" | "history" | "all") || "active";
    const date = (req.query.date as string) || undefined;
    const status =
      (req.query.status as
        | "ALL"
        | "PENDING"
        | "APPROVED"
        | "DENIED"
        | "EXPIRED"
        | "CANCELLED") || "ALL";
    const search = (req.query.search as string) || undefined;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);

    const result = await listAdminDeviceVerificationRequestsService({
      adminId: req.user.id,
      view,
      date,
      status,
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
    return handleError(res, error, "deviceVerification.listAdminRequests");
  }
};

export const approveSingleDeviceVerification = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }

    const requestId = req.params.requestId as string;
    const result = await approveSingleDeviceVerificationService(
      req.user.id,
      requestId
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.approveSingle");
  }
};

export const denySingleDeviceVerification = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }

    const requestId = req.params.requestId as string;
    const { reason } = req.body as { reason?: string };

    const result = await denySingleDeviceVerificationService(
      req.user.id,
      requestId,
      reason
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.denySingle");
  }
};

export const batchApproveDeviceVerifications = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }

    const { requestIds } = req.body as { requestIds: string[] };
    const result = await batchApproveDeviceVerificationsService(
      req.user.id,
      requestIds
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.batchApprove");
  }
};

export const approveDeviceVerificationsByDate = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id || !isAdminUser(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }

    const { date, includeExpiredSameDay } = req.body as {
      date: string;
      includeExpiredSameDay?: boolean;
    };

    const result = await approveDeviceVerificationsByDateService(
      req.user.id,
      date,
      Boolean(includeExpiredSameDay)
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.approveByDate");
  }
};

