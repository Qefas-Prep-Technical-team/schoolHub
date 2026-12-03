import crypto from "crypto";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import { getIO } from "../../../socket";
import {
  generateAccessToken,
  generateRefreshToken,
} from "../../../services/authService";
import { DeviceInfo } from "../../auth/auth.device";
import { createNotification } from "../../notification/notification.service";
import { resolveStudentActiveSchool } from "./student-preference.service";

const REQUEST_TTL_MS = 15 * 60 * 1000; // 15 minutes

export interface VerifiedPreAuthPayload {
  userId: string;
  userType: string;
}

export function verifyPreAuthToken(token: string): VerifiedPreAuthPayload | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "default_secret"
    ) as { userId?: string; userType?: string };
    if (!decoded?.userId || !decoded?.userType) return null;
    return {
      userId: decoded.userId,
      userType: String(decoded.userType).toUpperCase(),
    };
  } catch {
    return null;
  }
}

export function getIsoDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getEndOfDayUtc(dateStr?: string): Date {
  const base = dateStr
    ? new Date(`${dateStr}T23:59:59.999Z`)
    : new Date();
  if (!dateStr) {
    base.setUTCHours(23, 59, 59, 999);
  }
  return base;
}

function generateVerificationRefCode(): string {
  const digits = crypto.randomInt(1000, 9999);
  return `DV-${digits}`;
}

/**
 * Checks whether a student already has a same-day school-approved verification window
 * for this exact device on today's date.
 */
export async function hasActiveSameDaySchoolApproval(
  studentId: string,
  deviceModel: string,
  osVersion: string
): Promise<boolean> {
  const now = new Date();
  const today = getIsoDateString(now);

  const approved = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findFirst({
        where: {
          studentId,
          deviceModel,
          osVersion,
          status: "APPROVED",
          requestDate: today,
          approvedUntil: { gt: now },
        },
        select: { id: true },
      }),
    "hasActiveSameDaySchoolApproval"
  );

  return Boolean(approved);
}

/**
 * Creates (or returns an existing active) school-assisted device verification request
 * for a student who already proved their password via preAuthToken / tempToken.
 */
export async function createSchoolVerificationRequestService(params: {
  preAuthToken: string;
  authContext: "DEVICE" | "TWO_FACTOR";
  deviceInfo: DeviceInfo;
}) {
  const payload = verifyPreAuthToken(params.preAuthToken);
  if (!payload || payload.userType !== UserRole.STUDENT) {
    return {
      status: 401,
      success: false,
      message: "Your verification session has expired. Please sign in again.",
    };
  }

  const student = await withRetry(
    () =>
      prisma.student.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          name: true,
          email: true,
          studentCode: true,
          profileImage: true,
          allowSchoolDeviceVerification: true,
          classes: {
            take: 1,
            include: { class: { select: { name: true, section: true } } },
          },
        },
      }),
    "createSchoolVerificationRequest_student"
  );

  if (!student) {
    return { status: 404, success: false, message: "Student account not found." };
  }

  if (!student.allowSchoolDeviceVerification) {
    return {
      status: 403,
      success: false,
      message:
        "School-assisted device verification is not enabled for your account. Enable it in Settings → Security first, or verify with your email code.",
    };
  }

  const { schoolId, schoolName } = await resolveStudentActiveSchool(student.id);
  if (!schoolId) {
    return {
      status: 400,
      success: false,
      message:
        "Your account is not linked to an active school. Please verify using your email code instead.",
    };
  }

  const now = new Date();
  const today = getIsoDateString(now);

  // Expire any stale pending requests for this student
  await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.updateMany({
        where: {
          studentId: student.id,
          status: "PENDING",
          expiresAt: { lte: now },
        },
        data: { status: "EXPIRED" },
      }),
    "createSchoolVerificationRequest_expireStale"
  );

  // Deduplicate: reuse an active pending request from the same student + device
  const existingPending = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findFirst({
        where: {
          studentId: student.id,
          schoolId,
          status: "PENDING",
          deviceModel: params.deviceInfo.deviceModel,
          osVersion: params.deviceInfo.osVersion,
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: "desc" },
      }),
    "createSchoolVerificationRequest_findExisting"
  );

  if (existingPending) {
    return {
      status: 200,
      success: true,
      message: "Waiting for your school administrator to confirm verification.",
      data: {
        requestId: existingPending.id,
        verificationCode: existingPending.verificationCode,
        status: existingPending.status,
        schoolId,
        schoolName: schoolName || "Your School",
        deviceModel: existingPending.deviceModel,
        osVersion: existingPending.osVersion,
        expiresAt: existingPending.expiresAt,
        createdAt: existingPending.createdAt,
      },
    };
  }

  const expiresAt = new Date(now.getTime() + REQUEST_TTL_MS);
  const verificationCode = generateVerificationRefCode();

  const created = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.create({
        data: {
          studentId: student.id,
          schoolId,
          verificationCode,
          status: "PENDING",
          authContext: params.authContext,
          requestDate: today,
          deviceType: params.deviceInfo.deviceType,
          deviceModel: params.deviceInfo.deviceModel,
          osVersion: params.deviceInfo.osVersion,
          ipAddress: params.deviceInfo.ipAddress,
          location: params.deviceInfo.location || null,
          expiresAt,
        },
      }),
    "createSchoolVerificationRequest_create"
  );

  const primaryClass = student.classes[0]?.class;
  const classLabel = primaryClass
    ? [primaryClass.name, primaryClass.section].filter(Boolean).join(" ")
    : null;

  try {
    const io = getIO();
    io.to(`school:${schoolId}:admins`).emit("device-verification:new-request", {
      id: created.id,
      verificationCode: created.verificationCode,
      status: created.status,
      authContext: created.authContext,
      requestDate: created.requestDate,
      deviceType: created.deviceType,
      deviceModel: created.deviceModel,
      osVersion: created.osVersion,
      ipAddress: created.ipAddress,
      location: created.location,
      expiresAt: created.expiresAt,
      createdAt: created.createdAt,
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        studentCode: student.studentCode,
        profileImage: student.profileImage,
        className: classLabel,
      },
    });
  } catch {
    // Socket server not initialized
  }

  return {
    status: 201,
    success: true,
    message: "Verification request sent to your school administrator.",
    data: {
      requestId: created.id,
      verificationCode: created.verificationCode,
      status: created.status,
      schoolId,
      schoolName: schoolName || "Your School",
      deviceModel: created.deviceModel,
      osVersion: created.osVersion,
      expiresAt: created.expiresAt,
      createdAt: created.createdAt,
    },
  };
}

/**
 * Fallback polling endpoint for a student waiting on school approval.
 */
export async function getSchoolVerificationStatusService(
  requestId: string,
  preAuthToken: string
) {
  const payload = verifyPreAuthToken(preAuthToken);
  if (!payload || payload.userType !== UserRole.STUDENT) {
    return {
      status: 401,
      success: false,
      message: "Your verification session has expired. Please sign in again.",
    };
  }

  const record = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findUnique({
        where: { id: requestId },
        include: {
          school: { select: { id: true, name: true } },
        },
      }),
    "getSchoolVerificationStatus_find"
  );

  if (!record || record.studentId !== payload.userId) {
    return {
      status: 404,
      success: false,
      message: "Verification request not found.",
    };
  }

  let currentStatus = record.status;
  if (currentStatus === "PENDING" && record.expiresAt <= new Date()) {
    await withRetry(
      () =>
        prisma.schoolDeviceVerificationRequest.update({
          where: { id: record.id },
          data: { status: "EXPIRED" },
        }),
      "getSchoolVerificationStatus_expire"
    );
    currentStatus = "EXPIRED";
  }

  return {
    status: 200,
    success: true,
    data: {
      requestId: record.id,
      verificationCode: record.verificationCode,
      status: currentStatus,
      schoolName: record.school?.name || "Your School",
      expiresAt: record.expiresAt,
      reviewedByName: record.reviewedByName,
      reviewedAt: record.reviewedAt,
      denialReason: record.denialReason,
      consumed: Boolean(record.consumedAt),
    },
  };
}

/**
 * Atomically claims an APPROVED request and issues session tokens + same-day trust cookie.
 */
export async function completeSchoolVerificationService(params: {
  requestId: string;
  preAuthToken: string;
  deviceInfo: DeviceInfo;
}) {
  const payload = verifyPreAuthToken(params.preAuthToken);
  if (!payload || payload.userType !== UserRole.STUDENT) {
    return {
      status: 401,
      success: false,
      message: "Your verification session has expired. Please sign in again.",
    };
  }

  const record = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findUnique({
        where: { id: params.requestId },
        include: {
          school: { select: { id: true, name: true } },
        },
      }),
    "completeSchoolVerification_find"
  );

  if (!record || record.studentId !== payload.userId) {
    return {
      status: 404,
      success: false,
      message: "Verification request not found.",
    };
  }

  if (record.status !== "APPROVED") {
    return {
      status: 400,
      success: false,
      message:
        record.status === "DENIED"
          ? record.denialReason || "This verification request was denied by your school."
          : record.status === "EXPIRED"
            ? "This verification request has expired. Please send a new request."
            : "This request has not been approved yet.",
    };
  }

  // Atomic single-use claim to prevent replay
  const claimed = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.updateMany({
        where: {
          id: record.id,
          studentId: payload.userId,
          status: "APPROVED",
          consumedAt: null,
        },
        data: {
          consumedAt: new Date(),
        },
      }),
    "completeSchoolVerification_claim"
  );

  if (claimed.count === 0) {
    return {
      status: 409,
      success: false,
      message: "This verification approval has already been used.",
    };
  }

  const student = await withRetry(
    () =>
      prisma.student.findUnique({
        where: { id: payload.userId },
      }),
    "completeSchoolVerification_student"
  );

  if (!student || !student.isActive || student.status === "DEACTIVATED") {
    return {
      status: 403,
      success: false,
      message: "Student account is inactive or suspended.",
    };
  }

  const accessToken = generateAccessToken(student.id, UserRole.STUDENT);
  const refreshToken = await generateRefreshToken(
    student.id,
    UserRole.STUDENT,
    {
      ...params.deviceInfo,
      deviceModel: `${params.deviceInfo.deviceModel} (School Verified)`,
    }
  );

  // Same-day lab trust cookie (expires at end of today, not 365 days on shared school PCs)
  const endOfDay = record.approvedUntil || getEndOfDayUtc(record.requestDate);
  const remainingMs = Math.max(60_000, endOfDay.getTime() - Date.now());
  const deviceVerifiedToken = jwt.sign(
    {
      userId: student.id,
      deviceModel: params.deviceInfo.deviceModel,
      verifiedVia: "SCHOOL_ADMIN",
    },
    process.env.JWT_SECRET || "default_secret",
    { expiresIn: Math.floor(remainingMs / 1000) }
  );

  createNotification({
    recipientType: "STUDENT",
    recipientId: student.id,
    type: "GENERAL",
    title: "Device Login Approved by School",
    message: `${record.reviewedByName || "A school administrator"} at ${record.school?.name || "your school"} approved your login on ${params.deviceInfo.deviceModel}. This device trust expires at the end of today.`,
    meta: {
      priority: "HIGH",
      requestId: record.id,
      verificationCode: record.verificationCode,
      reviewedByName: record.reviewedByName,
      deviceModel: params.deviceInfo.deviceModel,
      ipAddress: params.deviceInfo.ipAddress,
    },
  }).catch(() => undefined);

  return {
    status: 200,
    success: true,
    message: "Device verified by school administrator.",
    cookies: {
      accessToken,
      refreshToken,
      deviceVerifiedToken,
      deviceVerifiedMaxAgeMs: remainingMs,
    },
    data: {
      user: {
        id: student.id,
        name: student.name,
        email: student.email,
        role: student.role,
        studentCode: student.studentCode,
        profileImage: student.profileImage,
        require2FA: student.isTwoFactorEnabled || false,
        hasPassword: Boolean(student.password),
        authProvider: student.authProvider || "EMAIL",
        allowSchoolDeviceVerification: Boolean(
          student.allowSchoolDeviceVerification
        ),
        plan: student.plan,
        tenantId: student.tenantId,
      },
      token: accessToken,
      accessToken,
      refreshToken,
      userRole: UserRole.STUDENT,
    },
  };
}

export async function cancelSchoolVerificationRequestService(
  requestId: string,
  preAuthToken: string
) {
  const payload = verifyPreAuthToken(preAuthToken);
  if (!payload || payload.userType !== UserRole.STUDENT) {
    return {
      status: 401,
      success: false,
      message: "Invalid or expired verification session.",
    };
  }

  const record = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findUnique({
        where: { id: requestId },
        select: { id: true, studentId: true, schoolId: true, status: true },
      }),
    "cancelSchoolVerification_find"
  );

  if (!record || record.studentId !== payload.userId) {
    return { status: 404, success: false, message: "Request not found." };
  }

  if (record.status === "PENDING") {
    await withRetry(
      () =>
        prisma.schoolDeviceVerificationRequest.update({
          where: { id: record.id },
          data: { status: "CANCELLED" },
        }),
      "cancelSchoolVerification_update"
    );

    try {
      const io = getIO();
      io.to(`school:${record.schoolId}:admins`).emit(
        "device-verification:updated",
        {
          requestId: record.id,
          status: "CANCELLED",
        }
      );
    } catch {
      // Socket not initialized
    }
  }

  return {
    status: 200,
    success: true,
    message: "Verification request cancelled.",
  };
}

