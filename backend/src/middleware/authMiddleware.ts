import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma, { isPoolTimeoutError, withRetry } from "../config/database";
import { POOL_TIMEOUT_RETRY_AFTER_SECONDS } from "../utils/error-handler";
import { markAuthQueriesDone } from "../utils/db-observability";

import {
  authCacheToken,
  getCachedAuthUser,
  hasCachedSession,
  invalidateAllAuthCache,
  invalidateUserAuthCache,
  setCachedAuthUser,
  setCachedSession,
} from "../utils/session-cache";

// ─── In-memory auth caches (30s, LRU 10k) ─────────────────────────────────────
// See utils/session-cache.ts. Only successful lookups are cached, and Prisma writes to
// refresh_tokens / user tables invalidate the affected user automatically.

/**
 * Drops cached auth state (user lookup and session check, every device) for a user.
 * The userType argument is accepted for existing callers; all of the user's entries are dropped.
 */
export function invalidateSessionCache(userId?: string, _userType?: string) {
  if (userId) {
    invalidateUserAuthCache(userId);
    return;
  }
  invalidateAllAuthCache();
}

// Only the columns the middleware reads: never load password hashes, 2FA secrets or tokens here.
const AUTH_ADMIN_SELECT = {
  isActive: true,
  tenantId: true,
  name: true,
  email: true,
  role: true,
} as const;

export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let decodedUserId: string | undefined;
  let decodedUserType: string | undefined;

  try {
    const authHeader = req.header("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.replace("Bearer ", "")
      : undefined;

    const token = bearerToken || req.cookies.token;

    if (!token) {
      console.warn(`[authMiddleware] Missing token | code=TOKEN_INVALID | route=${req.originalUrl}`);
      return res.status(401).json({
        success: false,
        code: "TOKEN_INVALID",
        message: "Access token required",
      });
    }

    const decoded: any = jwt.verify(token, process.env.JWT_ACCESS_SECRET!);
    decodedUserId = decoded.userId;
    decodedUserType = decoded.userType;

    let schoolId: string | undefined;
    let tenantId: string | undefined;
    let userName: string | undefined;
    let userEmail: string | undefined;
    let userRole: string | undefined;
    let adminRole: string | undefined;
    let examLockExamId: string | undefined;
    let examLockUntil: number | undefined;
    let userExists = false;

    // Captured before any lookup so a result racing with an invalidation is not cached.
    const cacheToken = authCacheToken(decoded.userId);

    // ── Cache check: skip DB on hot path (only active users are ever cached) ──
    const cached = getCachedAuthUser(decoded.userId, decoded.userType);
    if (cached) {
      userExists = true;
      schoolId = cached.schoolId;
      tenantId = cached.tenantId;
      userName = cached.name;
      userEmail = cached.email;
      userRole = cached.role;
      adminRole = cached.adminRole;
      examLockExamId = cached.examLockExamId;
      examLockUntil = cached.examLockUntil;
    } else {
      // ── DB lookup wrapped in withRetry ──────────────────────────────────
      if (decoded.userType === "ADMIN") {
        const admin = await withRetry(
          () =>
            prisma.admin.findUnique({
              where: { id: decoded.userId },
              select: {
                isActive: true,
                tenantId: true,
                name: true,
                email: true,
                role: true,
                schoolAdmins: {
                  where: { active: true },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                  select: { schoolId: true, role: true },
                },
              },
            }),
          "authMiddleware_admin_findUnique"
        );
        if (admin && admin.isActive !== false) {
          userExists = true;
          schoolId = admin.schoolAdmins[0]?.schoolId;
          adminRole = admin.schoolAdmins[0]?.role;
          tenantId = admin.tenantId;
          userName = admin.name;
          userEmail = admin.email;
          userRole = admin.role;
        }
      } else if (decoded.userType === "SUPER_ADMIN") {
        const admin = await withRetry(
          () =>
            prisma.admin.findUnique({
              where: { id: decoded.userId },
              select: AUTH_ADMIN_SELECT,
            }),
          "authMiddleware_superAdmin_findUnique"
        );
        if (admin && admin.isActive !== false) {
          userExists = true;
          tenantId = admin.tenantId;
          userName = admin.name;
          userEmail = admin.email;
          userRole = admin.role;
        }
      } else if (decoded.userType === "TEACHER") {
        const teacher = await withRetry(
          () =>
            prisma.teacher.findUnique({
              where: { id: decoded.userId },
              select: {
                id: true,
                isActive: true,
                isClaimed: true,
                activeSchoolId: true,
                primarySchoolId: true,
                currentSchoolId: true,
                schoolId: true,
                tenantId: true,
                name: true,
                email: true,
                role: true,
              },
            }),
          "authMiddleware_teacher_findUnique"
        );
        if (teacher && teacher.isActive !== false) {
          userExists = true;
          const candidateSchoolId =
            (teacher as any).activeSchoolId ||
            (teacher as any).primarySchoolId ||
            (teacher as any).currentSchoolId ||
            (teacher as any).schoolId ||
            undefined;

          if ((teacher as any).isClaimed !== false) {
            const activeSchoolLinks = await withRetry(
              () =>
                prisma.relationshipLink.findMany({
                  where: {
                    linkType: "SCHOOL_TEACHER",
                    status: "ACTIVE",
                    OR: [
                      { leftEntityId: teacher.id, leftEntityType: "TEACHER" },
                      { rightEntityId: teacher.id, rightEntityType: "TEACHER" },
                    ],
                  },
                  select: {
                    schoolId: true,
                    leftEntityType: true,
                    leftEntityId: true,
                    rightEntityType: true,
                    rightEntityId: true,
                  },
                }),
              "authMiddleware_teacher_activeSchoolLinks"
            );

            const linkedSchoolIds = activeSchoolLinks
              .map(
                (l) =>
                  l.schoolId ||
                  (l.leftEntityType === "SCHOOL"
                    ? l.leftEntityId
                    : l.rightEntityType === "SCHOOL"
                      ? l.rightEntityId
                      : null),
              )
              .filter(Boolean) as string[];

            if (candidateSchoolId && linkedSchoolIds.includes(candidateSchoolId)) {
              schoolId = candidateSchoolId;
            } else if (linkedSchoolIds.length > 0) {
              schoolId = linkedSchoolIds[0];
              prisma.teacher
                .update({
                  where: { id: teacher.id },
                  data: { activeSchoolId: schoolId },
                })
                .catch((e) =>
                  console.error(
                    "[authMiddleware] Failed to self-heal teacher activeSchoolId:",
                    e,
                  ),
                );
            } else {
              schoolId = undefined;
              if (candidateSchoolId) {
                prisma.teacher
                  .update({
                    where: { id: teacher.id },
                    data: {
                      activeSchoolId:
                        (teacher as any).activeSchoolId === candidateSchoolId
                          ? null
                          : (teacher as any).activeSchoolId,
                      primarySchoolId:
                        (teacher as any).primarySchoolId === candidateSchoolId
                          ? null
                          : (teacher as any).primarySchoolId,
                      currentSchoolId:
                        (teacher as any).currentSchoolId === candidateSchoolId
                          ? null
                          : (teacher as any).currentSchoolId,
                      schoolId:
                        (teacher as any).schoolId === candidateSchoolId
                          ? null
                          : (teacher as any).schoolId,
                    },
                  })
                  .catch((e) =>
                    console.error(
                      "[authMiddleware] Failed to clear stale teacher school pointers:",
                      e,
                    ),
                  );
              }
            }
          } else {
            schoolId = candidateSchoolId;
          }

          tenantId = (teacher as any).tenantId;
          userName = teacher.name;
          userEmail = teacher.email || undefined;
          userRole = teacher.role;
        }
      } else if (decoded.userType === "STUDENT") {
        const student = await withRetry(
          () =>
            prisma.student.findUnique({
              where: { id: decoded.userId },
              select: {
                isActive: true,
                schoolId: true,
                tenantId: true,
                name: true,
                email: true,
                examLockExamId: true,
                examLockUntil: true,
              },
            }),
          "authMiddleware_student_findUnique"
        );
        if (student && student.isActive !== false) {
          userExists = true;
          examLockExamId = student.examLockExamId || undefined;
          examLockUntil = student.examLockUntil ? student.examLockUntil.getTime() : undefined;
          schoolId = student.schoolId || undefined;
          tenantId = student.tenantId;
          userName = student.name;
          userEmail = student.email || undefined;
          userRole = "STUDENT";
        }
      } else if (decoded.userType === "PARENT") {
        const parent = await withRetry(
          () =>
            prisma.parent.findUnique({
              where: { id: decoded.userId },
              select: { isActive: true, tenantId: true, fullName: true, email: true },
            }),
          "authMiddleware_parent_findUnique"
        );
        if (parent && parent.isActive !== false) {
          userExists = true;
          tenantId = parent.tenantId;
          userName = parent.fullName;
          userEmail = parent.email || undefined;
          userRole = "PARENT";
        }
      } else {
        const [admin, teacher, student, parent] = await withRetry(
          () =>
            Promise.all([
              prisma.admin.findUnique({ where: { id: decoded.userId }, select: AUTH_ADMIN_SELECT }),
              prisma.teacher.findUnique({
                where: { id: decoded.userId },
                select: { isActive: true, name: true, email: true, role: true },
              }),
              prisma.student.findUnique({
                where: { id: decoded.userId },
                select: { isActive: true, name: true, email: true, role: true },
              }),
              prisma.parent.findUnique({
                where: { id: decoded.userId },
                select: { isActive: true, fullName: true, email: true, role: true },
              }),
            ]),
          "authMiddleware_multiRole_findUnique"
        );
        const matched = admin || teacher || student || parent;
        userExists = !!(matched && (matched as any).isActive !== false);
        if (matched) {
          userName = (matched as any).name || (matched as any).fullName;
          userEmail = (matched as any).email;
          userRole = (matched as any).role || decoded.userType;
        }
      }

      // Never cache a failed lookup: missing/inactive users are re-checked every time.
      if (userExists) {
        setCachedAuthUser(
          decoded.userId,
          decoded.userType,
          { schoolId, tenantId, name: userName, email: userEmail, role: userRole, adminRole, examLockExamId, examLockUntil },
          cacheToken,
        );
      }
    }

    if (!userExists) {
      console.warn(`[authMiddleware] 401 Issued | code=USER_INACTIVE | userId=${decoded.userId} (${decoded.userType}) | route=${req.originalUrl}`);
      return res.status(401).json({
        success: false,
        code: "USER_INACTIVE",
        message: "User account no longer exists or has been deactivated. Please log in again.",
      });
    }

    // Exam Hall Mode: while a supervised exam is in progress, the student's normal login only
    // reaches auth endpoints; everything else answers 423 so the app shows "Exam in progress".
    // The lock is a timestamp on the student row (already loaded/cached here): no extra query,
    // and it ends on its own even if a release write is missed.
    if (
      decoded.userType === "STUDENT" &&
      examLockExamId &&
      examLockUntil &&
      examLockUntil > Date.now() &&
      !/^\/api\/(auth|exam-hall)(\/|$|\?)/.test(req.originalUrl)
    ) {
      return res.status(423).json({
        success: false,
        code: "EXAM_IN_PROGRESS",
        examId: examLockExamId,
        message: "You have a supervised exam in progress. Return to your exam.",
      });
    }

    // Require schoolId for Teachers and Students (403 — not a session issue, don't logout)
    if ((decoded.userType === "TEACHER" || decoded.userType === "STUDENT") && !schoolId) {
      const allowedPatterns = [
        "/auth",
        "/links",
        "/subscription",
        "/notifications",
        "/settings",
        "/profile",
        "/schools",
        "/classes",
        "/teacher",
        "/student",
        "/sessions",
        "/grades",
        "/academic",
        "/support",
        "/ai-complaints",
        "/upload",
        "/payment",
        "/finance",
      ];

      const isAllowed = allowedPatterns.some((pattern) =>
        req.originalUrl.includes(pattern)
      );

      if (!isAllowed) {
        console.warn(
          `[authMiddleware] User ID "${decoded.userId}" (${decoded.userType}) has no schoolId on protected route ${req.originalUrl}`
        );
        return res.status(403).json({
          success: false,
          code: "SCHOOL_LINK_REQUIRED",
          message:
            "Your account is not linked to a school yet. Please contact your school admin.",
        });
      }
    }

    // Check if the session/device is still authorized and not revoked.
    // A positive result is cached for 30s per user + device; any refresh_tokens write for the
    // user (logout, rotation, revocation) or a user-record write (password change) drops it.
    const deviceModel = req.header("x-device-model") || undefined;
    const sessionCached = hasCachedSession(decoded.userId, deviceModel);
    let activeSession: { id: string; deviceModel: string | null } | null = null;

    if (!sessionCached && deviceModel) {
      activeSession = await withRetry(
        () =>
          prisma.refreshToken.findFirst({
            where: {
              userId: decoded.userId,
              isValid: true,
              deviceModel: deviceModel as string,
            },
            orderBy: { createdAt: "desc" },
            select: { id: true, deviceModel: true },
          }),
        "authMiddleware_session_findFirst_device"
      );
    }

    // Fallback (only if the device lookup found nothing): any valid session for this user
    if (!sessionCached && !activeSession) {
      activeSession = await withRetry(
        () =>
          prisma.refreshToken.findFirst({
            where: {
              userId: decoded.userId,
              isValid: true,
            },
            orderBy: { createdAt: "desc" },
            select: { id: true, deviceModel: true },
          }),
        "authMiddleware_session_findFirst_fallback"
      );

      // Opportunistically enrich deviceModel if it was previously Unknown Device
      if (activeSession && deviceModel && (!activeSession.deviceModel || activeSession.deviceModel === "Unknown Device")) {
        prisma.refreshToken
          .update({
            where: { id: activeSession.id },
            data: { deviceModel: String(deviceModel).slice(0, 100) },
          })
          .catch(() => { });
      }
    }

    if (!sessionCached && activeSession) {
      setCachedSession(decoded.userId, deviceModel, cacheToken);
    }

    if (!sessionCached && !activeSession) {
      console.warn(`[authMiddleware] 401 Issued | code=NO_SESSION_ROW | userId=${decoded.userId} | route=${req.originalUrl}`);
      return res.status(401).json({
        success: false,
        code: "NO_SESSION_ROW",
        message: "Session no longer valid. Please log in again.",
      });
    }

    req.user = {
      id: decoded.userId,
      userId: decoded.userId,
      userType: decoded.userType,
      schoolId: schoolId || undefined,
      tenantId: tenantId || undefined,
      name: userName || undefined,
      email: userEmail || undefined,
      role: userRole || decoded.userType,
      adminRole: adminRole || undefined,
    };

    markAuthQueriesDone(); // dev-only query counting (no-op outside a counted request)
    next();
  } catch (error: any) {
    if (error instanceof jwt.TokenExpiredError) {
      console.warn(`[authMiddleware] 401 Issued | code=TOKEN_EXPIRED | userId=${decodedUserId || "unknown"} | route=${req.originalUrl}`);
      return res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message: "Session expired, please login again",
      });
    }

    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.NotBeforeError) {
      console.warn(`[authMiddleware] 401 Issued | code=TOKEN_INVALID | userId=${decodedUserId || "unknown"} | route=${req.originalUrl} | reason=${error.message}`);
      return res.status(401).json({
        success: false,
        code: "TOKEN_INVALID",
        message: "Invalid token",
      });
    }

    // Non-auth error (database connection, Prisma, unexpected runtime errors)
    // NEVER return 401 for server/network/DB blips, so clients don't drop user credentials!
    console.error("[authMiddleware] 503 Service Unavailable encountered:", {
      name: error?.name,
      message: error?.message,
      code: error?.code,
      meta: error?.meta,
      userId: decodedUserId,
      route: req.originalUrl,
      stack: error?.stack,
    });

    if (isPoolTimeoutError(error)) {
      res.setHeader("Retry-After", POOL_TIMEOUT_RETRY_AFTER_SECONDS);
    }
    return res.status(503).json({
      success: false,
      code: "SERVICE_UNAVAILABLE",
      message: "Temporary error, please retry",
    });
  }
};


/**
 * Middleware to restrict route access to specific UserRole(s)
 */
export const requireRoles = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.userType)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to access this resource",
      });
    }
    next();
  };
};