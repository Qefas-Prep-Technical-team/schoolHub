import { Request, Response } from "express";
import { handleError } from "../../../utils/error-handler";
import { extractDeviceInfo } from "../../auth/auth.device";
import {
  createSchoolVerificationRequestService,
  getSchoolVerificationStatusService,
  completeSchoolVerificationService,
  cancelSchoolVerificationRequestService,
} from "../services/school-verification.service";

export const createSchoolVerificationRequest = async (
  req: Request,
  res: Response
) => {
  try {
    const { preAuthToken, authContext } = req.body as {
      preAuthToken: string;
      authContext?: "DEVICE" | "TWO_FACTOR";
    };

    const deviceInfo = extractDeviceInfo(req);
    const result = await createSchoolVerificationRequestService({
      preAuthToken,
      authContext: authContext || "DEVICE",
      deviceInfo,
    });

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.createSchoolRequest");
  }
};

export const getSchoolVerificationStatus = async (
  req: Request,
  res: Response
) => {
  try {
    const requestId = req.params.requestId as string;
    const preAuthToken =
      (req.headers["x-pre-auth-token"] as string) ||
      (req.query.preAuthToken as string) ||
      "";

    const result = await getSchoolVerificationStatusService(
      requestId,
      preAuthToken
    );

    return res.status(result.status).json({
      success: result.success,
      ...(result.message ? { message: result.message } : {}),
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.getSchoolStatus");
  }
};

export const completeSchoolVerification = async (
  req: Request,
  res: Response
) => {
  try {
    const { requestId, preAuthToken } = req.body as {
      requestId: string;
      preAuthToken: string;
    };

    const deviceInfo = extractDeviceInfo(req);
    const result = await completeSchoolVerificationService({
      requestId,
      preAuthToken,
      deviceInfo,
    });

    if (result.success && result.cookies) {
      const isProd = process.env.NODE_ENV === "production";
      res.cookie("token", result.cookies.accessToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: 24 * 60 * 60 * 1000,
      });
      res.cookie("refreshToken", result.cookies.refreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
      // Same-day trust cookie for shared school computers (expires at end of day)
      res.cookie("deviceVerified", result.cookies.deviceVerifiedToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: result.cookies.deviceVerifiedMaxAgeMs,
      });
    }

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
      ...(result.data ? { data: result.data } : {}),
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.completeSchool");
  }
};

export const cancelSchoolVerificationRequest = async (
  req: Request,
  res: Response
) => {
  try {
    const requestId = req.params.requestId as string;
    const { preAuthToken } = req.body as { preAuthToken: string };

    const result = await cancelSchoolVerificationRequestService(
      requestId,
      preAuthToken
    );

    return res.status(result.status).json({
      success: result.success,
      message: result.message,
    });
  } catch (error) {
    return handleError(res, error, "deviceVerification.cancelSchoolRequest");
  }
};

