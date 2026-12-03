import { ExamDayStatus, ExamDayTargetScope } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import { getIO } from "../../../socket";
import { createNotification } from "../../notification/notification.service";
import { resolveAuthorizedAdminSchool } from "./admin-verification.service";
import { resolveStudentActiveSchool } from "./student-preference.service";
import { getIsoDateString } from "./school-verification.service";

export interface CreateExamDayPayload {
  title: string;
  notes?: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  classIds: string[];
  targetScope: "ALL_CLASS_STUDENTS" | "SELECTED_STUDENTS";
  studentIds?: string[];
}

export interface ListExamDaysParams {
  adminId: string;
  view: "active" | "upcoming" | "history" | "all";
  date?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface ActiveExamDayMatch {
  id: string;
  schoolId: string;
  schoolName: string;
  title: string;
  examDate: string;
  startsAt: Date;
  endsAt: Date;
  className: string | null;
}

export interface DeviceInfoSnapshot {
  deviceType?: string;
  deviceModel: string;
  osVersion: string;
  ipAddress: string;
  userAgent?: string;
}

function broadcastExamDayEvent(
  schoolId: string,
  event: "exam-day:updated" | "exam-day:student-login",
  payload: Record<string, unknown>
) {
  try {
    getIO().to(`school-admins:${schoolId}`).emit(event, payload);
  } catch {
    // Non-fatal if socket server is not ready
  }
}

async function syncExamDayStatusesForSchool(schoolId: string, now: Date) {
  // 1. Mark sessions past endsAt as ENDED
  await withRetry(
    () =>
      prisma.examDaySession.updateMany({
        where: {
          schoolId,
          status: { in: [ExamDayStatus.SCHEDULED, ExamDayStatus.ACTIVE] },
          endsAt: { lte: now },
        },
        data: {
          status: ExamDayStatus.ENDED,
          isEnabled: false,
        },
      }),
    "syncExamDay_markEnded"
  );

  // 2. Mark enabled SCHEDULED sessions whose window has started as ACTIVE
  await withRetry(
    () =>
      prisma.examDaySession.updateMany({
        where: {
          schoolId,
          status: ExamDayStatus.SCHEDULED,
          isEnabled: true,
          startsAt: { lte: now },
          endsAt: { gt: now },
        },
        data: {
          status: ExamDayStatus.ACTIVE,
        },
      }),
    "syncExamDay_markActive"
  );
}

export async function getExamDaySetupOptionsService(adminId: string) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to configure Exam Day for this school.",
    };
  }

  const classes = await withRetry(
    () =>
      prisma.class.findMany({
        where: { schoolId: ctx.schoolId },
        orderBy: [{ name: "asc" }, { section: "asc" }],
        select: {
          id: true,
          name: true,
          section: true,
          level: true,
          enrollments: {
            select: {
              student: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  studentCode: true,
                  isActive: true,
                },
              },
            },
          },
        },
      }),
    "getExamDaySetupOptions"
  );

  const formattedClasses = classes.map((cls) => {
    const activeStudents = cls.enrollments
      .map((e) => e.student)
      .filter((s) => Boolean(s) && s.isActive)
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      id: cls.id,
      name: cls.name,
      section: cls.section,
      displayName: [cls.name, cls.section].filter(Boolean).join(" "),
      level: cls.level,
      studentCount: activeStudents.length,
      students: activeStudents.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        studentCode: s.studentCode,
      })),
    };
  });

  return {
    status: 200,
    success: true,
    data: {
      schoolId: ctx.schoolId,
      schoolName: ctx.schoolName,
      classes: formattedClasses,
    },
  };
}

export async function createExamDaySessionService(
  adminId: string,
  payload: CreateExamDayPayload
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to configure Exam Day for this school.",
    };
  }

  const startsAt = new Date(payload.startsAt);
  const endsAt = new Date(payload.endsAt);
  const now = new Date();

  if (endsAt <= now) {
    return {
      status: 400,
      success: false,
      message: "Exam Day end time must be in the future.",
    };
  }

  const uniqueClassIds = Array.from(new Set(payload.classIds));

  // Verify all selected classes belong to the admin's school
  const schoolClasses = await withRetry(
    () =>
      prisma.class.findMany({
        where: {
          id: { in: uniqueClassIds },
          schoolId: ctx.schoolId,
        },
        select: {
          id: true,
          name: true,
          section: true,
        },
      }),
    "createExamDay_verifyClasses"
  );

  if (schoolClasses.length !== uniqueClassIds.length) {
    return {
      status: 400,
      success: false,
      message: "One or more selected classes do not belong to your school.",
    };
  }

  const targetScope =
    payload.targetScope === "SELECTED_STUDENTS"
      ? ExamDayTargetScope.SELECTED_STUDENTS
      : ExamDayTargetScope.ALL_CLASS_STUDENTS;

  let verifiedStudentIds: string[] = [];

  if (targetScope === ExamDayTargetScope.SELECTED_STUDENTS) {
    const requestedStudentIds = Array.from(new Set(payload.studentIds || []));
    const enrollments = await withRetry(
      () =>
        prisma.classEnrollment.findMany({
          where: {
            classId: { in: uniqueClassIds },
            studentId: { in: requestedStudentIds },
          },
          select: { studentId: true },
        }),
      "createExamDay_verifyStudents"
    );

    const enrolledSet = new Set(enrollments.map((e) => e.studentId));
    verifiedStudentIds = requestedStudentIds.filter((id) => enrolledSet.has(id));

    if (verifiedStudentIds.length === 0) {
      return {
        status: 400,
        success: false,
        message:
          "None of the selected students are enrolled in the chosen class(es).",
      };
    }
  }

  const initialStatus =
    startsAt <= now && endsAt > now
      ? ExamDayStatus.ACTIVE
      : ExamDayStatus.SCHEDULED;

  const created = await withRetry(
    () =>
      prisma.examDaySession.create({
        data: {
          schoolId: ctx.schoolId,
          title: payload.title.trim(),
          notes: payload.notes?.trim() || null,
          examDate: payload.examDate,
          startsAt,
          endsAt,
          targetScope,
          isEnabled: true,
          status: initialStatus,
          createdByAdminId: ctx.adminId,
          createdByName: ctx.adminName,
          classes: {
            create: uniqueClassIds.map((classId) => ({ classId })),
          },
          ...(verifiedStudentIds.length > 0
            ? {
                students: {
                  create: verifiedStudentIds.map((studentId) => ({ studentId })),
                },
              }
            : {}),
        },
        include: {
          classes: {
            include: {
              class: { select: { id: true, name: true, section: true } },
            },
          },
          _count: {
            select: {
              students: true,
              accessLogs: true,
            },
          },
        },
      }),
    "createExamDay_insert"
  );

  broadcastExamDayEvent(ctx.schoolId, "exam-day:updated", {
    examDayId: created.id,
    action: "CREATED",
    status: created.status,
  });

  return {
    status: 201,
    success: true,
    message:
      initialStatus === ExamDayStatus.ACTIVE
        ? `Exam Day "${created.title}" is now ACTIVE.`
        : `Exam Day "${created.title}" has been scheduled for ${created.examDate}.`,
    data: {
      id: created.id,
      title: created.title,
      examDate: created.examDate,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      targetScope: created.targetScope,
      isEnabled: created.isEnabled,
      status: created.status,
      classes: created.classes.map((c) => ({
        id: c.class.id,
        name: [c.class.name, c.class.section].filter(Boolean).join(" "),
      })),
      selectedStudentCount: created._count.students,
      accessLogCount: created._count.accessLogs,
    },
  };
}

export async function listExamDaySessionsService(params: ListExamDaysParams) {
  const ctx = await resolveAuthorizedAdminSchool(params.adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to view Exam Day settings for this school.",
    };
  }

  const now = new Date();
  const today = getIsoDateString(now);
  await syncExamDayStatusesForSchool(ctx.schoolId, now);

  const where: Record<string, unknown> = {
    schoolId: ctx.schoolId,
  };

  if (params.view === "active") {
    where.isEnabled = true;
    where.startsAt = { lte: now };
    where.endsAt = { gt: now };
    where.status = ExamDayStatus.ACTIVE;
  } else if (params.view === "upcoming") {
    where.status = { in: [ExamDayStatus.ACTIVE, ExamDayStatus.SCHEDULED] };
    where.endsAt = { gt: now };
  } else if (params.view === "history") {
    where.OR = [
      { status: { in: [ExamDayStatus.ENDED, ExamDayStatus.CANCELLED] } },
      { endsAt: { lte: now } },
    ];
  }

  if (params.date) {
    where.examDate = params.date;
  }

  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim();
    const searchCondition = {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { createdByName: { contains: q, mode: "insensitive" } },
        {
          classes: {
            some: {
              class: { name: { contains: q, mode: "insensitive" } },
            },
          },
        },
      ],
    };
    if (where.OR) {
      where.AND = [{ OR: where.OR }, searchCondition];
      delete where.OR;
    } else {
      Object.assign(where, searchCondition);
    }
  }

  const skip = (params.page - 1) * params.limit;

  const [
    items,
    total,
    activeLiveSessions,
    scheduledCount,
    todayAccessLogsCount,
  ] = await withRetry(
    () =>
      Promise.all([
        prisma.examDaySession.findMany({
          where,
          orderBy: [{ startsAt: "desc" }],
          skip,
          take: params.limit,
          include: {
            classes: {
              include: {
                class: {
                  select: {
                    id: true,
                    name: true,
                    section: true,
                    _count: { select: { enrollments: true } },
                  },
                },
              },
            },
            _count: {
              select: {
                students: true,
                accessLogs: true,
              },
            },
          },
        }),
        prisma.examDaySession.count({ where }),
        prisma.examDaySession.findMany({
          where: {
            schoolId: ctx.schoolId,
            isEnabled: true,
            status: ExamDayStatus.ACTIVE,
            startsAt: { lte: now },
            endsAt: { gt: now },
          },
          select: {
            id: true,
            title: true,
            examDate: true,
            startsAt: true,
            endsAt: true,
            targetScope: true,
            classes: {
              select: {
                class: {
                  select: {
                    name: true,
                    section: true,
                    _count: { select: { enrollments: true } },
                  },
                },
              },
            },
            _count: { select: { students: true, accessLogs: true } },
          },
        }),
        prisma.examDaySession.count({
          where: {
            schoolId: ctx.schoolId,
            status: ExamDayStatus.SCHEDULED,
            endsAt: { gt: now },
          },
        }),
        prisma.examDayAccessLog.count({
          where: {
            schoolId: ctx.schoolId,
            loggedInAt: { gte: new Date(`${today}T00:00:00.000Z`) },
          },
        }),
      ]),
    "listExamDaySessions"
  );

  const formattedItems = items.map((s) => {
    const classList = s.classes.map((c) => ({
      id: c.class.id,
      name: [c.class.name, c.class.section].filter(Boolean).join(" "),
      studentCount: c.class._count.enrollments,
    }));
    const coveredStudentsCount =
      s.targetScope === ExamDayTargetScope.SELECTED_STUDENTS
        ? s._count.students
        : classList.reduce((acc, c) => acc + c.studentCount, 0);

    const isLiveNow =
      s.isEnabled &&
      s.status === ExamDayStatus.ACTIVE &&
      s.startsAt <= now &&
      s.endsAt > now;

    return {
      id: s.id,
      title: s.title,
      notes: s.notes,
      examDate: s.examDate,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      targetScope: s.targetScope,
      isEnabled: s.isEnabled,
      status: s.status,
      isLiveNow,
      createdByName: s.createdByName,
      endedEarlyAt: s.endedEarlyAt,
      endedByName: s.endedByName,
      createdAt: s.createdAt,
      classes: classList,
      coveredStudentsCount,
      accessLogCount: s._count.accessLogs,
    };
  });

  const liveSummary = activeLiveSessions.map((s) => {
    const classNames = s.classes.map((c) =>
      [c.class.name, c.class.section].filter(Boolean).join(" ")
    );
    const coveredCount =
      s.targetScope === ExamDayTargetScope.SELECTED_STUDENTS
        ? s._count.students
        : s.classes.reduce((acc, c) => acc + c.class._count.enrollments, 0);
    return {
      id: s.id,
      title: s.title,
      examDate: s.examDate,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      classNames,
      coveredCount,
      accessLogCount: s._count.accessLogs,
    };
  });

  return {
    status: 200,
    success: true,
    data: {
      schoolId: ctx.schoolId,
      schoolName: ctx.schoolName,
      stats: {
        activeNowCount: activeLiveSessions.length,
        scheduledCount,
        todayAccessLogsCount,
      },
      activeLiveSessions: liveSummary,
      items: formattedItems,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.limit)),
      },
    },
  };
}

export async function getExamDaySessionDetailsService(
  adminId: string,
  examDayId: string,
  page: number,
  limit: number
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to view Exam Day details.",
    };
  }

  const now = new Date();
  await syncExamDayStatusesForSchool(ctx.schoolId, now);

  const session = await withRetry(
    () =>
      prisma.examDaySession.findUnique({
        where: { id: examDayId },
        include: {
          classes: {
            include: {
              class: {
                select: {
                  id: true,
                  name: true,
                  section: true,
                  _count: { select: { enrollments: true } },
                },
              },
            },
          },
          students: {
            include: {
              student: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  studentCode: true,
                },
              },
            },
          },
        },
      }),
    "getExamDayDetails_session"
  );

  if (!session || session.schoolId !== ctx.schoolId) {
    return {
      status: 404,
      success: false,
      message: "Exam Day session not found.",
    };
  }

  const skip = (page - 1) * limit;
  const [logs, totalLogs] = await withRetry(
    () =>
      Promise.all([
        prisma.examDayAccessLog.findMany({
          where: { examDayId: session.id },
          orderBy: { loggedInAt: "desc" },
          skip,
          take: limit,
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                studentCode: true,
              },
            },
          },
        }),
        prisma.examDayAccessLog.count({ where: { examDayId: session.id } }),
      ]),
    "getExamDayDetails_logs"
  );

  return {
    status: 200,
    success: true,
    data: {
      session: {
        id: session.id,
        title: session.title,
        notes: session.notes,
        examDate: session.examDate,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        targetScope: session.targetScope,
        isEnabled: session.isEnabled,
        status: session.status,
        isLiveNow:
          session.isEnabled &&
          session.status === ExamDayStatus.ACTIVE &&
          session.startsAt <= now &&
          session.endsAt > now,
        createdByName: session.createdByName,
        endedEarlyAt: session.endedEarlyAt,
        endedByName: session.endedByName,
        createdAt: session.createdAt,
        classes: session.classes.map((c) => ({
          id: c.class.id,
          name: [c.class.name, c.class.section].filter(Boolean).join(" "),
          studentCount: c.class._count.enrollments,
        })),
        selectedStudents: session.students.map((s) => ({
          id: s.student.id,
          name: s.student.name,
          email: s.student.email,
          studentCode: s.student.studentCode,
        })),
      },
      logs: logs.map((l) => ({
        id: l.id,
        student: l.student,
        className: l.className,
        deviceType: l.deviceType,
        deviceModel: l.deviceModel,
        osVersion: l.osVersion,
        ipAddress: l.ipAddress,
        bypassedDeviceCheck: l.bypassedDeviceCheck,
        bypassed2FA: l.bypassed2FA,
        loggedInAt: l.loggedInAt,
      })),
      pagination: {
        page,
        limit,
        total: totalLogs,
        totalPages: Math.max(1, Math.ceil(totalLogs / limit)),
      },
    },
  };
}

export async function toggleExamDaySessionService(
  adminId: string,
  examDayId: string,
  isEnabled: boolean
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to update Exam Day sessions.",
    };
  }

  const session = await withRetry(
    () => prisma.examDaySession.findUnique({ where: { id: examDayId } }),
    "toggleExamDay_find"
  );

  if (!session || session.schoolId !== ctx.schoolId) {
    return { status: 404, success: false, message: "Exam Day session not found." };
  }

  const now = new Date();
  if (isEnabled && session.endsAt <= now) {
    return {
      status: 400,
      success: false,
      message:
        "This Exam Day window has already ended. Create a new Exam Day session instead.",
    };
  }

  const nextStatus = isEnabled
    ? session.startsAt <= now
      ? ExamDayStatus.ACTIVE
      : ExamDayStatus.SCHEDULED
    : session.status === ExamDayStatus.ENDED
      ? ExamDayStatus.ENDED
      : ExamDayStatus.CANCELLED;

  const updated = await withRetry(
    () =>
      prisma.examDaySession.update({
        where: { id: session.id },
        data: {
          isEnabled,
          status: nextStatus,
          ...(!isEnabled
            ? {
                endedEarlyAt: now,
                endedByAdminId: ctx.adminId,
                endedByName: ctx.adminName,
              }
            : {
                endedEarlyAt: null,
                endedByAdminId: null,
                endedByName: null,
              }),
        },
      }),
    "toggleExamDay_update"
  );

  broadcastExamDayEvent(ctx.schoolId, "exam-day:updated", {
    examDayId: updated.id,
    action: isEnabled ? "ENABLED" : "DISABLED",
    status: updated.status,
  });

  return {
    status: 200,
    success: true,
    message: isEnabled
      ? `Exam Day "${updated.title}" turned ON.`
      : `Exam Day "${updated.title}" turned OFF. Normal verification now applies.`,
    data: {
      id: updated.id,
      isEnabled: updated.isEnabled,
      status: updated.status,
    },
  };
}

export async function endExamDaySessionEarlyService(
  adminId: string,
  examDayId: string
) {
  const ctx = await resolveAuthorizedAdminSchool(adminId);
  if (!ctx) {
    return {
      status: 403,
      success: false,
      message: "You do not have permission to end Exam Day sessions.",
    };
  }

  const session = await withRetry(
    () => prisma.examDaySession.findUnique({ where: { id: examDayId } }),
    "endExamDay_find"
  );

  if (!session || session.schoolId !== ctx.schoolId) {
    return { status: 404, success: false, message: "Exam Day session not found." };
  }

  const now = new Date();
  const updated = await withRetry(
    () =>
      prisma.examDaySession.update({
        where: { id: session.id },
        data: {
          isEnabled: false,
          status: ExamDayStatus.ENDED,
          endedEarlyAt: now,
          endedByAdminId: ctx.adminId,
          endedByName: ctx.adminName,
        },
      }),
    "endExamDay_update"
  );

  broadcastExamDayEvent(ctx.schoolId, "exam-day:updated", {
    examDayId: updated.id,
    action: "ENDED_EARLY",
    status: updated.status,
  });

  return {
    status: 200,
    success: true,
    message: `Exam Day "${updated.title}" ended immediately.`,
    data: {
      id: updated.id,
      isEnabled: updated.isEnabled,
      status: updated.status,
      endedEarlyAt: updated.endedEarlyAt,
    },
  };
}

/**
 * Called during student login to check whether the student is currently covered
 * by an active, enabled Exam Day session for their school and class/roster.
 */
export async function findActiveExamDayForStudent(
  studentId: string
): Promise<ActiveExamDayMatch | null> {
  const activeSchool = await resolveStudentActiveSchool(studentId);
  if (!activeSchool.schoolId) return null;

  const now = new Date();

  // Fetch student's enrolled classes in this school
  const enrollments = await withRetry(
    () =>
      prisma.classEnrollment.findMany({
        where: {
          studentId,
          class: { schoolId: activeSchool.schoolId as string },
        },
        include: {
          class: { select: { id: true, name: true, section: true } },
        },
      }),
    "findActiveExamDay_enrollments"
  );

  const studentClassIds = enrollments.map((e) => e.classId);

  const candidate = await withRetry(
    () =>
      prisma.examDaySession.findFirst({
        where: {
          schoolId: activeSchool.schoolId as string,
          isEnabled: true,
          status: { in: [ExamDayStatus.SCHEDULED, ExamDayStatus.ACTIVE] },
          startsAt: { lte: now },
          endsAt: { gt: now },
          OR: [
            ...(studentClassIds.length > 0
              ? [
                  {
                    targetScope: ExamDayTargetScope.ALL_CLASS_STUDENTS,
                    classes: { some: { classId: { in: studentClassIds } } },
                  },
                ]
              : []),
            {
              targetScope: ExamDayTargetScope.SELECTED_STUDENTS,
              students: { some: { studentId } },
            },
          ],
        },
        orderBy: { endsAt: "asc" },
        include: {
          classes: {
            include: {
              class: { select: { id: true, name: true, section: true } },
            },
          },
        },
      }),
    "findActiveExamDay_match"
  );

  if (!candidate) return null;

  // Ensure DB status reflects ACTIVE if it was still SCHEDULED
  if (candidate.status === ExamDayStatus.SCHEDULED) {
    prisma.examDaySession
      .update({
        where: { id: candidate.id },
        data: { status: ExamDayStatus.ACTIVE },
      })
      .catch(() => undefined);
  }

  const matchingClass = enrollments.find((e) =>
    candidate.classes.some((c) => c.classId === e.classId)
  )?.class;

  const className = matchingClass
    ? [matchingClass.name, matchingClass.section].filter(Boolean).join(" ")
    : candidate.classes[0]?.class
      ? [candidate.classes[0].class.name, candidate.classes[0].class.section]
          .filter(Boolean)
          .join(" ")
      : null;

  return {
    id: candidate.id,
    schoolId: activeSchool.schoolId,
    schoolName: activeSchool.schoolName || "Your School",
    title: candidate.title,
    examDate: candidate.examDate,
    startsAt: candidate.startsAt,
    endsAt: candidate.endsAt,
    className,
  };
}

export async function recordExamDayAccess(params: {
  examDay: ActiveExamDayMatch;
  studentId: string;
  studentName: string;
  deviceInfo: DeviceInfoSnapshot;
  bypassedDeviceCheck: boolean;
  bypassed2FA: boolean;
}) {
  try {
    const log = await withRetry(
      () =>
        prisma.examDayAccessLog.create({
          data: {
            examDayId: params.examDay.id,
            schoolId: params.examDay.schoolId,
            studentId: params.studentId,
            className: params.examDay.className,
            deviceType: params.deviceInfo.deviceType || "desktop",
            deviceModel: params.deviceInfo.deviceModel,
            osVersion: params.deviceInfo.osVersion,
            ipAddress: params.deviceInfo.ipAddress,
            userAgent: params.deviceInfo.userAgent || null,
            bypassedDeviceCheck: params.bypassedDeviceCheck,
            bypassed2FA: params.bypassed2FA,
          },
        }),
      "recordExamDayAccess"
    );

    broadcastExamDayEvent(params.examDay.schoolId, "exam-day:student-login", {
      examDayId: params.examDay.id,
      logId: log.id,
      studentId: params.studentId,
      studentName: params.studentName,
      className: params.examDay.className,
      loggedInAt: log.loggedInAt,
    });

    createNotification({
      recipientType: "STUDENT",
      recipientId: params.studentId,
      type: "GENERAL",
      title: "Exam Day Sign-In Recorded",
      message: `Your account was signed into on ${params.deviceInfo.deviceModel} during "${params.examDay.title}" at ${params.examDay.schoolName} with Exam Day mode active.`,
      meta: {
        priority: "MEDIUM",
        examDayId: params.examDay.id,
        examDayTitle: params.examDay.title,
        deviceModel: params.deviceInfo.deviceModel,
        ipAddress: params.deviceInfo.ipAddress,
      },
    }).catch(() => undefined);
  } catch (err) {
    console.error("[ExamDay] Failed to record Exam Day access log:", err);
  }
}

