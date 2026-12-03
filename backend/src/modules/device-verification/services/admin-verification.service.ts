import crypto from "crypto";
import { AdminRole, DeviceVerificationRequestStatus } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import { getIO } from "../../../socket";
import { getEndOfDayUtc, getIsoDateString } from "./school-verification.service";

const ALLOWED_ADMIN_ROLES: AdminRole[] = [
  AdminRole.SCHOOL_OWNER,
  AdminRole.PRINCIPAL,
  AdminRole.REGISTRAR,
  AdminRole.SUPPORT,
];

interface AuthorizedAdminContext {
  adminId: string;
  adminName: string;
  schoolId: string;
  schoolName: string;
  role: AdminRole;
}

export async function resolveAuthorizedAdminSchool(
  adminId: string
): Promise<AuthorizedAdminContext | null> {
  const admin = await withRetry(
    () =>
      prisma.admin.findUnique({
        where: { id: adminId },
        select: {
          id: true,
          name: true,
          schoolAdmins: {
            where: { active: true },
            include: { school: { select: { id: true, name: true } } },
            orderBy: { createdAt: "desc" },
          },
        },
      }),
    "resolveAuthorizedAdminSchool"
  );

  if (!admin || admin.schoolAdmins.length === 0) return null;

  const authorizedLink = admin.schoolAdmins.find((sa) =>
    ALLOWED_ADMIN_ROLES.includes(sa.role)
  );
  if (!authorizedLink || !authorizedLink.school) return null;

  return {
    adminId: admin.id,
    adminName: admin.name,
    schoolId: authorizedLink.school.id,
    schoolName: authorizedLink.school.name,
    role: authorizedLink.role,
  };
}

export interface AdminListRequestsParams {
  adminId: string;
  view: "active" | "history" | "all";
  date?: string;
  status: "ALL" | "PENDING" | "APPROVED" | "DENIED" | "EXPIRED" | "CANCELLED";
  search?: string;
  page: number;
  limit: number;
}

export async function listAdminDeviceVerificationRequestsService(
  params: AdminListRequestsParams
) {
  const ctx = await resolveAuthorizedAdminSchool(params.adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message:
        "You do not have permission to manage student device verifications for this school.",
    };
  }

  const now = new Date();
  const today = getIsoDateString(now);

  // Auto-expire stale PENDING requests for this school before listing
  await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.updateMany({
        where: {
          schoolId: ctx.schoolId,
          status: "PENDING",
          expiresAt: { lte: now },
        },
        data: { status: "EXPIRED" },
      }),
    "listAdminDeviceVerifications_expireStale"
  );

  const where: Record<string, unknown> = {
    schoolId: ctx.schoolId,
  };

  if (params.view === "active") {
    where.status = "PENDING";
    where.expiresAt = { gt: now };
  } else if (params.view === "history") {
    if (params.status && params.status !== "ALL" && params.status !== "PENDING") {
      where.status = params.status;
    } else {
      where.status = { in: ["APPROVED", "DENIED", "EXPIRED", "CANCELLED"] };
    }
  } else if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  if (params.date) {
    where.requestDate = params.date;
  }

  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) {
    where.OR = [
      { verificationCode: { contains: trimmedSearch, mode: "insensitive" } },
      { deviceModel: { contains: trimmedSearch, mode: "insensitive" } },
      { ipAddress: { contains: trimmedSearch, mode: "insensitive" } },
      {
        student: {
          OR: [
            { name: { contains: trimmedSearch, mode: "insensitive" } },
            { email: { contains: trimmedSearch, mode: "insensitive" } },
            { studentCode: { contains: trimmedSearch, mode: "insensitive" } },
          ],
        },
      },
    ];
  }

  const skip = (params.page - 1) * params.limit;

  const [
    items,
    total,
    activePendingCount,
    pendingOnSelectedDate,
    expiredSameDayCount,
    approvedTodayCount,
    deniedTodayCount,
    totalHistoryCount,
  ] = await withRetry(
    () =>
      Promise.all([
        prisma.schoolDeviceVerificationRequest.findMany({
          where,
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                studentCode: true,
                profileImage: true,
                classes: {
                  take: 1,
                  include: { class: { select: { name: true, section: true } } },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          skip,
          take: params.limit,
        }),
        prisma.schoolDeviceVerificationRequest.count({ where }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: "PENDING",
            expiresAt: { gt: now },
          },
        }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: "PENDING",
            requestDate: params.date || today,
            expiresAt: { gt: now },
          },
        }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: "EXPIRED",
            requestDate: params.date || today,
          },
        }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: "APPROVED",
            requestDate: today,
          },
        }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: "DENIED",
            requestDate: today,
          },
        }),
        prisma.schoolDeviceVerificationRequest.count({
          where: {
            schoolId: ctx.schoolId,
            status: { in: ["APPROVED", "DENIED", "EXPIRED", "CANCELLED"] },
          },
        }),
      ]),
    "listAdminDeviceVerifications_query"
  );

  const formattedItems = items.map((row) => {
    const primaryClass = row.student.classes[0]?.class;
    const className = primaryClass
      ? [primaryClass.name, primaryClass.section].filter(Boolean).join(" ")
      : null;

    return {
      id: row.id,
      verificationCode: row.verificationCode,
      status: row.status,
      authContext: row.authContext,
      requestDate: row.requestDate,
      deviceType: row.deviceType,
      deviceModel: row.deviceModel,
      osVersion: row.osVersion,
      ipAddress: row.ipAddress,
      location: row.location,
      expiresAt: row.expiresAt,
      approvedUntil: row.approvedUntil,
      reviewedByAdminId: row.reviewedByAdminId,
      reviewedByName: row.reviewedByName,
      reviewedAt: row.reviewedAt,
      denialReason: row.denialReason,
      batchId: row.batchId,
      consumedAt: row.consumedAt,
      createdAt: row.createdAt,
      student: {
        id: row.student.id,
        name: row.student.name,
        email: row.student.email,
        studentCode: row.student.studentCode,
        profileImage: row.student.profileImage,
        className,
      },
    };
  });

  return {
    status: 200,
    success: true,
    data: {
      schoolId: ctx.schoolId,
      schoolName: ctx.schoolName,
      items: formattedItems,
      pagination: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.max(1, Math.ceil(total / params.limit)),
      },
      summary: {
        activePendingCount,
        pendingOnSelectedDate,
        expiredOnSelectedDate: expiredSameDayCount,
        approvedTodayCount,
        deniedTodayCount,
        totalHistoryCount,
        selectedDate: params.date || today,
      },
    },
  };
}

function emitResolutionEvents(
  requests: Array<{ id: string; schoolId: string }>,
  status: DeviceVerificationRequestStatus,
  reviewedByName: string,
  reason?: string | null
) {
  try {
    const io = getIO();
    const schoolIds = new Set<string>();
    for (const r of requests) {
      schoolIds.add(r.schoolId);
      io.to(`device-verification:${r.id}`).emit("device-verification:resolved", {
        requestId: r.id,
        status,
        reviewedByName,
        reason: reason || null,
      });
    }
    for (const schoolId of schoolIds) {
      io.to(`school:${schoolId}:admins`).emit("device-verification:updated", {
        status,
        count: requests.length,
        requestIds: requests.map((r) => r.id),
      });
    }
  } catch {
    // Socket server may not be initialized
  }
}

export async function approveSingleDeviceVerificationService(
  adminId: string,
  requestId: string
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to approve device verifications.",
    };
  }

  const record = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findUnique({
        where: { id: requestId },
        include: {
          student: { select: { id: true, name: true, allowSchoolDeviceVerification: true } },
        },
      }),
    "approveSingleDeviceVerification_find"
  );

  if (!record || record.schoolId !== ctx.schoolId) {
    return {
      status: 404,
      success: false,
      message: "Verification request not found for your school.",
    };
  }

  if (!record.student.allowSchoolDeviceVerification) {
    return {
      status: 403,
      success: false,
      message: "This student has disabled school-assisted device verification.",
    };
  }

  const now = new Date();
  const today = getIsoDateString(now);

  // Allow approving active PENDING requests OR re-authorizing a same-day EXPIRED request
  const canApprove =
    (record.status === "PENDING" && record.expiresAt > now) ||
    (record.status === "EXPIRED" && record.requestDate === today);

  if (!canApprove) {
    return {
      status: 400,
      success: false,
      message:
        record.status === "APPROVED"
          ? "This request has already been approved."
          : record.status === "DENIED"
            ? "This request was already denied."
            : "This request has expired and cannot be approved.",
    };
  }

  const approvedUntil = getEndOfDayUtc(record.requestDate);

  const updated = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.update({
        where: { id: record.id },
        data: {
          status: "APPROVED",
          reviewedByAdminId: ctx.adminId,
          reviewedByName: ctx.adminName,
          reviewedAt: now,
          approvedUntil,
          denialReason: null,
        },
      }),
    "approveSingleDeviceVerification_update"
  );

  emitResolutionEvents(
    [{ id: updated.id, schoolId: updated.schoolId }],
    "APPROVED",
    ctx.adminName
  );

  return {
    status: 200,
    success: true,
    message: `Approved device login for ${record.student.name}.`,
    data: {
      id: updated.id,
      status: updated.status,
      reviewedByName: updated.reviewedByName,
      reviewedAt: updated.reviewedAt,
      approvedUntil: updated.approvedUntil,
    },
  };
}

export async function denySingleDeviceVerificationService(
  adminId: string,
  requestId: string,
  reason?: string
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to deny device verifications.",
    };
  }

  const record = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findUnique({
        where: { id: requestId },
        include: { student: { select: { name: true } } },
      }),
    "denySingleDeviceVerification_find"
  );

  if (!record || record.schoolId !== ctx.schoolId) {
    return {
      status: 404,
      success: false,
      message: "Verification request not found for your school.",
    };
  }

  if (record.status !== "PENDING") {
    return {
      status: 400,
      success: false,
      message: `Cannot deny a request that is already ${record.status.toLowerCase()}.`,
    };
  }

  const cleanReason =
    reason?.trim() || "Denied by school administrator.";
  const now = new Date();

  const updated = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.update({
        where: { id: record.id },
        data: {
          status: "DENIED",
          reviewedByAdminId: ctx.adminId,
          reviewedByName: ctx.adminName,
          reviewedAt: now,
          denialReason: cleanReason,
        },
      }),
    "denySingleDeviceVerification_update"
  );

  emitResolutionEvents(
    [{ id: updated.id, schoolId: updated.schoolId }],
    "DENIED",
    ctx.adminName,
    cleanReason
  );

  return {
    status: 200,
    success: true,
    message: `Denied device login request for ${record.student.name}.`,
    data: {
      id: updated.id,
      status: updated.status,
      reviewedByName: updated.reviewedByName,
      reviewedAt: updated.reviewedAt,
      denialReason: updated.denialReason,
    },
  };
}

export async function batchApproveDeviceVerificationsService(
  adminId: string,
  requestIds: string[]
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to batch approve device verifications.",
    };
  }

  const now = new Date();
  const eligible = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findMany({
        where: {
          id: { in: requestIds },
          schoolId: ctx.schoolId,
          status: "PENDING",
          expiresAt: { gt: now },
          student: { allowSchoolDeviceVerification: true },
        },
        select: { id: true, schoolId: true, requestDate: true },
      }),
    "batchApproveDeviceVerifications_find"
  );

  if (eligible.length === 0) {
    return {
      status: 400,
      success: false,
      message: "No active eligible pending requests were found in your selection.",
    };
  }

  const batchId = `BATCH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const eligibleIds = eligible.map((r) => r.id);
  const approvedUntil = getEndOfDayUtc(getIsoDateString(now));

  await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.updateMany({
        where: { id: { in: eligibleIds } },
        data: {
          status: "APPROVED",
          reviewedByAdminId: ctx.adminId,
          reviewedByName: ctx.adminName,
          reviewedAt: now,
          approvedUntil,
          batchId,
          denialReason: null,
        },
      }),
    "batchApproveDeviceVerifications_updateMany"
  );

  emitResolutionEvents(eligible, "APPROVED", ctx.adminName);

  return {
    status: 200,
    success: true,
    message: `Batch approved ${eligible.length} student device ${eligible.length === 1 ? "request" : "requests"}.`,
    data: {
      batchId,
      approvedCount: eligible.length,
      skippedCount: Math.max(0, requestIds.length - eligible.length),
      approvedIds: eligibleIds,
    },
  };
}

/**
 * Approves all eligible device verification requests submitted for a particular calendar date (YYYY-MM-DD).
 * Supports optionally including earlier timed-out requests from that same date so students can re-sign in smoothly.
 */
export async function approveDeviceVerificationsByDateService(
  adminId: string,
  date: string,
  includeExpiredSameDay: boolean
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to approve device verifications.",
    };
  }

  const now = new Date();
  const statusFilter: DeviceVerificationRequestStatus[] = includeExpiredSameDay
    ? ["PENDING", "EXPIRED"]
    : ["PENDING"];

  const eligible = await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.findMany({
        where: {
          schoolId: ctx.schoolId,
          requestDate: date,
          status: { in: statusFilter },
          ...(includeExpiredSameDay ? {} : { expiresAt: { gt: now } }),
          student: { allowSchoolDeviceVerification: true },
        },
        select: { id: true, schoolId: true, requestDate: true },
      }),
    "approveDeviceVerificationsByDate_find"
  );

  if (eligible.length === 0) {
    return {
      status: 400,
      success: false,
      message: `No eligible device verification requests found for ${date}.`,
    };
  }

  const batchId = `DAY-${date.replace(/-/g, "")}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const eligibleIds = eligible.map((r) => r.id);
  const approvedUntil = getEndOfDayUtc(date);

  await withRetry(
    () =>
      prisma.schoolDeviceVerificationRequest.updateMany({
        where: { id: { in: eligibleIds } },
        data: {
          status: "APPROVED",
          reviewedByAdminId: ctx.adminId,
          reviewedByName: ctx.adminName,
          reviewedAt: now,
          approvedUntil,
          batchId,
          denialReason: null,
        },
      }),
    "approveDeviceVerificationsByDate_updateMany"
  );

  emitResolutionEvents(eligible, "APPROVED", ctx.adminName);

  return {
    status: 200,
    success: true,
    message: `Approved ${eligible.length} student device ${eligible.length === 1 ? "request" : "requests"} for ${date}.`,
    data: {
      batchId,
      date,
      approvedCount: eligible.length,
      approvedIds: eligibleIds,
    },
  };
}

