import crypto from "crypto";
import jwt from "jsonwebtoken";
import { NextFunction, Request, Response } from "express";
import { deviceHashesMatch, hashDeviceSecret, isValidDeviceSecret } from "./hall-crypto";

/**
 * Exam session: a short-lived, exam-only token for one attempt (docs/EXAM_HALL_MODE.md, 7.4).
 *
 * - Signed with EXAM_SESSION_JWT_SECRET. If that is not set, a key is derived from
 *   JWT_ACCESS_SECRET with a fixed label, so exam tokens and normal access tokens are still
 *   never interchangeable. Set EXAM_SESSION_JWT_SECRET in production.
 * - Bound to the device: the token carries the device-secret hash, and every request must also
 *   send the device secret. A copied token is useless on another device.
 * - Checked with no database query. Revocation (device moved) is checked by the write endpoints,
 *   which already read the attempt row.
 * - Sent in headers (x-exam-session, x-exam-device) rather than cookies set by the API, so it works
 *   whether or not the API shares a domain with the web app.
 */

export const EXAM_SESSION_HEADER = "x-exam-session";
export const EXAM_DEVICE_HEADER = "x-exam-device";

/** Time after the attempt's expiry during which the session still works (late saves, final submit). */
export const EXAM_SESSION_GRACE_MS = 10 * 60 * 1000;

let cachedKey: string | null = null;
const sessionKey = (): string => {
  if (cachedKey) return cachedKey;
  const explicit = process.env.EXAM_SESSION_JWT_SECRET;
  if (explicit && explicit.length >= 16) {
    cachedKey = explicit;
  } else {
    const base = process.env.JWT_ACCESS_SECRET;
    if (!base) throw new Error("EXAM_SESSION_JWT_SECRET (or JWT_ACCESS_SECRET) must be set");
    cachedKey = crypto.createHmac("sha256", base).update("qefas-exam-session-v1").digest("hex");
  }
  return cachedKey;
};

export interface ExamSessionClaims {
  sub: string; // studentId
  examId: string;
  attemptId: string;
  dth: string; // device secret hash
  scope: "exam";
}

export interface ExamSessionContext {
  studentId: string;
  examId: string;
  attemptId: string;
  deviceHash: string;
}

declare global {
  namespace Express {
    interface Request {
      examSession?: ExamSessionContext;
    }
  }
}

/** Expiry: the attempt's expiry (or the exam's end) plus the grace window; 12 hours if neither exists. */
export const examSessionExpiry = (attemptExpiresAt: Date | null, examEndDate: Date | null): Date => {
  const base = attemptExpiresAt ?? examEndDate;
  if (base) return new Date(base.getTime() + EXAM_SESSION_GRACE_MS);
  return new Date(Date.now() + 12 * 60 * 60 * 1000);
};

export const signExamSession = (args: {
  studentId: string;
  examId: string;
  attemptId: string;
  deviceHash: string;
  expiresAt: Date;
}): string => {
  const claims: ExamSessionClaims = {
    sub: args.studentId,
    examId: args.examId,
    attemptId: args.attemptId,
    dth: args.deviceHash,
    scope: "exam",
  };
  const expSeconds = Math.max(Math.floor(args.expiresAt.getTime() / 1000), Math.floor(Date.now() / 1000) + 60);
  return jwt.sign({ ...claims, exp: expSeconds }, sessionKey(), { algorithm: "HS256" });
};

const deny = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ success: false, code, message });

/** Reads the device secret header and returns its hash, or null if missing/malformed. */
export const deviceHashFromRequest = (req: Request): string | null => {
  const raw = req.header(EXAM_DEVICE_HEADER);
  return isValidDeviceSecret(raw) ? hashDeviceSecret(raw) : null;
};

/** Zero-query auth for /exam-hall/exams/:examId/* endpoints. */
export const authenticateExamSession = (req: Request, res: Response, next: NextFunction) => {
  const token = req.header(EXAM_SESSION_HEADER);
  if (!token) return deny(res, 401, "EXAM_SESSION_REQUIRED", "Exam session required. Enter the exam again.");

  let claims: ExamSessionClaims;
  try {
    claims = jwt.verify(token, sessionKey(), { algorithms: ["HS256"] }) as unknown as ExamSessionClaims;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return deny(res, 401, "EXAM_SESSION_EXPIRED", "This exam session has ended.");
    }
    return deny(res, 401, "EXAM_SESSION_INVALID", "Exam session is not valid. Enter the exam again.");
  }

  if (claims.scope !== "exam" || !claims.sub || !claims.examId || !claims.attemptId || !claims.dth) {
    return deny(res, 401, "EXAM_SESSION_INVALID", "Exam session is not valid. Enter the exam again.");
  }

  const deviceHash = deviceHashFromRequest(req);
  if (!deviceHashesMatch(deviceHash, claims.dth)) {
    return deny(res, 403, "EXAM_DEVICE_MISMATCH", "This exam session belongs to another device.");
  }

  const routeExamId = req.params.examId;
  if (routeExamId && routeExamId !== claims.examId) {
    return deny(res, 403, "EXAM_SESSION_WRONG_EXAM", "This exam session is for a different exam.");
  }

  req.examSession = {
    studentId: claims.sub,
    examId: claims.examId,
    attemptId: claims.attemptId,
    deviceHash: claims.dth,
  };
  next();
};

/**
 * Reads a previous exam session token, accepting an expired one (signature still checked).
 * Used only by the resume endpoint to know which attempt to look at.
 */
export const verifyPreviousSession = (
  token: string | undefined,
): { studentId: string; examId: string; attemptId: string } | null => {
  if (!token) return null;
  try {
    const claims = jwt.verify(token, sessionKey(), {
      algorithms: ["HS256"],
      ignoreExpiration: true,
    }) as unknown as ExamSessionClaims;
    if (claims.scope !== "exam" || !claims.sub || !claims.examId || !claims.attemptId) return null;
    return { studentId: claims.sub, examId: claims.examId, attemptId: claims.attemptId };
  } catch {
    return null;
  }
};

/**
 * Optional normal login on hall entry endpoints (which have no authenticateToken).
 * Only used to *restrict* entry (the student code must belong to the logged-in student), so a
 * signature + expiry check is enough; no session lookup is needed.
 */
export const optionalLoggedInUser = (req: Request): { userId: string; userType: string } | null => {
  const header = req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : req.cookies?.token;
  if (!token || !process.env.JWT_ACCESS_SECRET) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET) as { userId?: string; userType?: string };
    if (!decoded?.userId || !decoded.userType) return null;
    return { userId: decoded.userId, userType: decoded.userType };
  } catch {
    return null;
  }
};
