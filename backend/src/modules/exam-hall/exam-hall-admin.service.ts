import { ExamAttemptStatus, ExamDeviceChangePolicy, UserRole } from "@prisma/client";
import prisma, { withRetry } from "../../config/database";
import { submitExamAttemptService } from "../exam/exam-attempt.service";
import { getHallExam } from "./hall-cache";
import { accessCodeBoard, generateAccessCodeSecret } from "./hall-crypto";
import { HallError } from "./hall-errors";
import { recordHallEvent } from "./exam-hall.service";

/**
 * Hall Screen (invigilator) services. Allowed: SUPER_ADMIN, an active admin of the exam's
 * school, and the teacher attached to the exam (the exam's teacher or a teacher of one of its papers).
 */

const MAX_ROSTER_STUDENTS = 3_000;
const MAX_EXTEND_MINUTES = 180;

export interface Invigilator {
  id: string;
  userType: string;
}

export const assertCanInvigilate = async (user: Invigilator | undefined, examId: string) => {
  if (!user) throw new HallError(401, "UNAUTHORIZED", "Login required.");
  const exam = await getHallExam(examId);
  if (!exam) throw new HallError(404, "EXAM_NOT_FOUND", "Exam not found.");

  if (user.userType === "SUPER_ADMIN") return exam;

  if (user.userType === UserRole.ADMIN && exam.schoolId) {
    const link = await withRetry(
      () =>
        prisma.schoolAdmin.findFirst({
          where: { adminId: user.id, schoolId: exam.schoolId!, active: true },
          select: { id: true },
        }),
      "examHall.admin.schoolAdmin",
    );
    if (link) return exam;
  }

  if (
    user.userType === UserRole.TEACHER &&
    (exam.teacherId === user.id || exam.papers.some((p) => p.teacherId === user.id))
  ) {
    return exam;
  }

  throw new HallError(403, "FORBIDDEN", "You are not allowed to run this exam's hall.");
};

const examOverview = (exam: Awaited<ReturnType<typeof assertCanInvigilate>>) => ({
  id: exam.id,
  title: exam.title,
  className: exam.className,
  status: exam.status,
  startDate: exam.startDate,
  endDate: exam.endDate,
  durationMinutes: exam.effectiveDurationMinutes || null,
  requiresAccessCode: exam.requiresAccessCode,
  deviceChangePolicy: exam.deviceChangePolicy,
  paperCount: exam.papers.length,
});

// ─── Settings ────────────────────────────────────────────────────────────────

export const updateHallSettingsService = async (
  user: Invigilator,
  examId: string,
  body: { requiresAccessCode?: unknown; deviceChangePolicy?: unknown },
) => {
  const exam = await assertCanInvigilate(user, examId);
  const data: { requiresAccessCode?: boolean; deviceChangePolicy?: ExamDeviceChangePolicy; accessCodeSecret?: string } = {};

  if (body.requiresAccessCode !== undefined) {
    if (typeof body.requiresAccessCode !== "boolean") {
      throw new HallError(400, "INVALID_BODY", "requiresAccessCode must be true or false.");
    }
    data.requiresAccessCode = body.requiresAccessCode;
    if (body.requiresAccessCode) {
      // The exam session and the account lock need an end: a duration or an end date.
      if (!(exam.effectiveDurationMinutes > 0) && !exam.endDate) {
        throw new HallError(
          400,
          "SUPERVISION_NEEDS_TIME_LIMIT",
          "Set a duration or an end date before turning on supervised mode.",
        );
      }
      if (!exam.accessCodeSecret) data.accessCodeSecret = generateAccessCodeSecret();
    }
  }
  if (body.deviceChangePolicy !== undefined) {
    if (!Object.values(ExamDeviceChangePolicy).includes(body.deviceChangePolicy as ExamDeviceChangePolicy)) {
      throw new HallError(400, "INVALID_BODY", "deviceChangePolicy must be BLOCK or AUTO_SUBMIT.");
    }
    data.deviceChangePolicy = body.deviceChangePolicy as ExamDeviceChangePolicy;
  }
  if (Object.keys(data).length === 0) return examOverview(exam);

  await withRetry(
    () => prisma.exam.update({ where: { id: examId }, data, select: { id: true } }),
    "examHall.admin.updateSettings",
  );
  const fresh = await getHallExam(examId);
  return examOverview(fresh!);
};

// ─── Access code ─────────────────────────────────────────────────────────────

export const getCodeBoardService = async (user: Invigilator, examId: string) => {
  let exam = await assertCanInvigilate(user, examId);
  if (!exam.requiresAccessCode) {
    throw new HallError(409, "NOT_SUPERVISED", "Turn on supervised mode for this exam first.");
  }
  if (!exam.accessCodeSecret) {
    await withRetry(
      () =>
        prisma.exam.updateMany({
          where: { id: examId, accessCodeSecret: null },
          data: { accessCodeSecret: generateAccessCodeSecret() },
        }),
      "examHall.admin.createSecret",
    );
    exam = (await getHallExam(examId))!;
  }
  return { exam: examOverview(exam), ...accessCodeBoard(exam.accessCodeSecret!) };
};

export const resetCodeService = async (user: Invigilator, examId: string) => {
  await assertCanInvigilate(user, examId);
  await withRetry(
    () =>
      prisma.exam.update({
        where: { id: examId },
        data: { accessCodeSecret: generateAccessCodeSecret() },
        select: { id: true },
      }),
    "examHall.admin.resetSecret",
  );
  recordHallEvent({ examId, type: "CODE_RESET", detail: { by: user.id } });
  return getCodeBoardService(user, examId);
};

// ─── Roster ──────────────────────────────────────────────────────────────────

/**
 * First call (no `since`): eligible students + every attempt + open requests + recent alerts.
 * Later calls: only rows changed since the previous poll (uses the (examId, updatedAt) indexes).
 */
export const getRosterService = async (user: Invigilator, examId: string, sinceRaw?: string) => {
  const exam = await assertCanInvigilate(user, examId);
  const sinceMs = sinceRaw ? Date.parse(sinceRaw) : NaN;
  const since = Number.isFinite(sinceMs) ? new Date(sinceMs - 2_000) : null; // small overlap for clock/commit skew
  const serverNow = new Date();

  const [students, attempts, requests, events] = await Promise.all([
    since ? Promise.resolve(null) : loadEligibleStudents(exam),
    withRetry(
      () =>
        prisma.examAttempt.findMany({
          where: { examId, ...(since ? { updatedAt: { gt: since } } : {}) },
          select: {
            id: true,
            studentId: true,
            status: true,
            entryMode: true,
            startedAt: true,
            submittedAt: true,
            expiresAt: true,
            lastActivityAt: true,
            deviceId: true,
            deviceTokenHash: true,
            updatedAt: true,
            student: { select: { name: true, studentCode: true } },
          },
        }),
      "examHall.admin.roster.attempts",
    ),
    withRetry(
      () =>
        prisma.examDeviceChangeRequest.findMany({
          where: since ? { examId, updatedAt: { gt: since } } : { examId, status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 200,
          select: {
            id: true,
            attemptId: true,
            status: true,
            deviceLabel: true,
            ipAddress: true,
            createdAt: true,
            attempt: { select: { studentId: true } },
          },
        }),
      "examHall.admin.roster.requests",
    ),
    withRetry(
      () =>
        prisma.examHallEvent.findMany({
          where: {
            examId,
            type: { in: ["WRONG_CODE_LOCKOUT", "DEVICE_BLOCKED", "AUTO_SUBMITTED_DEVICE", "CODE_RESET"] },
            createdAt: { gt: since ?? new Date(serverNow.getTime() - 6 * 3600_000) },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
          select: { id: true, type: true, studentId: true, attemptId: true, detail: true, createdAt: true },
        }),
      "examHall.admin.roster.events",
    ),
  ]);

  return {
    serverNow: serverNow.toISOString(),
    incremental: !!since,
    exam: examOverview(exam),
    students,
    attempts: attempts.map((a) => ({
      id: a.id,
      studentId: a.studentId,
      studentName: a.student?.name ?? null,
      studentCode: a.student?.studentCode ?? null,
      status: a.status,
      entryMode: a.entryMode,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      expiresAt: a.expiresAt,
      lastActivityAt: a.lastActivityAt,
      deviceLabel: a.deviceId,
      deviceBound: !!a.deviceTokenHash,
      updatedAt: a.updatedAt,
    })),
    requests: requests.map((r) => ({
      id: r.id,
      attemptId: r.attemptId,
      studentId: r.attempt.studentId,
      status: r.status,
      deviceLabel: r.deviceLabel,
      ipAddress: r.ipAddress,
      createdAt: r.createdAt,
    })),
    events,
  };
};

const loadEligibleStudents = async (exam: Awaited<ReturnType<typeof assertCanInvigilate>>) => {
  const select = { id: true, name: true, studentCode: true, profileImage: true, departmentId: true } as const;
  let rows: Array<{ id: string; name: string; studentCode: string; profileImage: string | null; departmentId: string | null }>;
  if (exam.classId) {
    const enrollments = await withRetry(
      () =>
        prisma.classEnrollment.findMany({
          where: { classId: exam.classId! },
          select: { student: { select } },
          take: MAX_ROSTER_STUDENTS,
        }),
      "examHall.admin.roster.classStudents",
    );
    rows = enrollments.map((e) => e.student);
  } else if (exam.schoolId) {
    rows = await withRetry(
      () =>
        prisma.student.findMany({
          where: {
            schoolId: exam.schoolId,
            isActive: true,
            ...(exam.departmentIds.length > 0 ? { departmentId: { in: exam.departmentIds } } : {}),
          },
          select,
          orderBy: { name: "asc" },
          take: MAX_ROSTER_STUDENTS,
        }),
      "examHall.admin.roster.schoolStudents",
    );
  } else {
    rows = [];
  }
  if (exam.classId && exam.departmentIds.length > 0) {
    rows = rows.filter((s) => !s.departmentId || exam.departmentIds.includes(s.departmentId));
  }
  return rows
    .map(({ departmentId: _d, ...s }) => s)
    .sort((a, b) => a.name.localeCompare(b.name));
};

// ─── Device-change requests ──────────────────────────────────────────────────

const loadPendingRequest = async (examId: string, requestId: string) => {
  const request = await withRetry(
    () =>
      prisma.examDeviceChangeRequest.findUnique({
        where: { id: requestId },
        select: {
          id: true,
          examId: true,
          status: true,
          attemptId: true,
          deviceTokenHash: true,
          attempt: { select: { studentId: true, status: true } },
        },
      }),
    "examHall.admin.request",
  );
  if (!request || request.examId !== examId) throw new HallError(404, "REQUEST_NOT_FOUND", "Request not found.");
  if (request.status !== "PENDING") {
    throw new HallError(409, "REQUEST_RESOLVED", "This request has already been handled.");
  }
  return request;
};

export const approveDeviceRequestService = async (user: Invigilator, examId: string, requestId: string) => {
  await assertCanInvigilate(user, examId);
  const request = await loadPendingRequest(examId, requestId);
  if (request.attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
    throw new HallError(409, "ATTEMPT_NOT_ACTIVE", "This exam is no longer in progress.");
  }
  const now = new Date();
  await withRetry(
    () =>
      prisma.$transaction([
        // The old device is revoked by this: its token's device hash no longer matches the attempt.
        prisma.examAttempt.update({
          where: { id: request.attemptId },
          data: { deviceTokenHash: request.deviceTokenHash },
          select: { id: true },
        }),
        prisma.examDeviceChangeRequest.update({
          where: { id: request.id },
          data: { status: "APPROVED", resolvedById: user.id, resolvedAt: now },
          select: { id: true },
        }),
        prisma.examDeviceChangeRequest.updateMany({
          where: { attemptId: request.attemptId, status: "PENDING", id: { not: request.id } },
          data: { status: "REJECTED", resolvedById: user.id, resolvedAt: now },
        }),
      ]),
    "examHall.admin.approve",
  );
  recordHallEvent({
    examId,
    studentId: request.attempt.studentId,
    attemptId: request.attemptId,
    type: "DEVICE_MOVED",
    detail: { by: user.id, requestId },
  });
  return { status: "APPROVED" };
};

export const rejectDeviceRequestService = async (user: Invigilator, examId: string, requestId: string) => {
  await assertCanInvigilate(user, examId);
  const request = await loadPendingRequest(examId, requestId);
  await withRetry(
    () =>
      prisma.examDeviceChangeRequest.update({
        where: { id: request.id },
        data: { status: "REJECTED", resolvedById: user.id, resolvedAt: new Date() },
        select: { id: true },
      }),
    "examHall.admin.reject",
  );
  return { status: "REJECTED" };
};

// ─── Attempt actions ─────────────────────────────────────────────────────────

const loadExamAttempt = async (examId: string, attemptId: string) => {
  const attempt = await withRetry(
    () =>
      prisma.examAttempt.findUnique({
        where: { id: attemptId },
        select: { id: true, examId: true, studentId: true, status: true, expiresAt: true },
      }),
    "examHall.admin.attempt",
  );
  if (!attempt || attempt.examId !== examId) throw new HallError(404, "ATTEMPT_NOT_FOUND", "Attempt not found.");
  return attempt;
};

export const forceSubmitAttemptService = async (user: Invigilator, examId: string, attemptId: string) => {
  await assertCanInvigilate(user, examId);
  const attempt = await loadExamAttempt(examId, attemptId);
  if (attempt.status === ExamAttemptStatus.SUBMITTED || attempt.status === ExamAttemptStatus.SCORED) {
    return { status: attempt.status, alreadySubmitted: true };
  }
  const result = await submitExamAttemptService({ examId, studentId: attempt.studentId });
  recordHallEvent({ examId, studentId: attempt.studentId, attemptId, type: "FORCE_SUBMITTED", detail: { by: user.id } });
  return { status: result.status, alreadySubmitted: false };
};

const parseMinutes = (raw: unknown) => {
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_EXTEND_MINUTES) {
    throw new HallError(400, "INVALID_MINUTES", `Minutes must be a whole number from 1 to ${MAX_EXTEND_MINUTES}.`);
  }
  return minutes;
};

export const extendAttemptService = async (user: Invigilator, examId: string, attemptId: string, rawMinutes: unknown) => {
  await assertCanInvigilate(user, examId);
  const minutes = parseMinutes(rawMinutes);
  const attempt = await loadExamAttempt(examId, attemptId);
  if (attempt.status !== ExamAttemptStatus.IN_PROGRESS || !attempt.expiresAt) {
    throw new HallError(409, "ATTEMPT_NOT_ACTIVE", "Only a timed exam in progress can be extended.");
  }
  const addMs = minutes * 60_000;
  const expiresAt = new Date(attempt.expiresAt.getTime() + addMs);
  await withRetry(
    () =>
      prisma.$transaction([
        prisma.examAttempt.update({ where: { id: attemptId }, data: { expiresAt }, select: { id: true } }),
        prisma.student.updateMany({
          where: { id: attempt.studentId, examLockExamId: examId, examLockUntil: { not: null } },
          data: { examLockUntil: new Date(expiresAt.getTime() + 10 * 60_000) },
        }),
      ]),
    "examHall.admin.extend",
  );
  recordHallEvent({ examId, studentId: attempt.studentId, attemptId, type: "TIME_EXTENDED", detail: { by: user.id, minutes } });
  return { expiresAt: expiresAt.toISOString() };
};

/** After an outage: gives every in-progress attempt of the exam extra minutes in one statement. */
export const extendAllService = async (user: Invigilator, examId: string, rawMinutes: unknown) => {
  await assertCanInvigilate(user, examId);
  const minutes = parseMinutes(rawMinutes);
  const updated = await withRetry(
    () =>
      prisma.$executeRaw`
        UPDATE "exam_attempts"
        SET "expiresAt" = "expiresAt" + make_interval(mins => ${minutes}::int), "updatedAt" = NOW()
        WHERE "examId" = ${examId} AND "status" = 'IN_PROGRESS' AND "expiresAt" IS NOT NULL
      `,
    "examHall.admin.extendAll",
  );
  // Locks follow the attempts. Raw SQL skips the auth-cache write hook, so other instances may
  // keep the old lock end for up to 30s; the lock only gets longer here, never shorter.
  await withRetry(
    () =>
      prisma.$executeRaw`
        UPDATE "Student"
        SET "examLockUntil" = "examLockUntil" + make_interval(mins => ${minutes}::int)
        WHERE "examLockExamId" = ${examId} AND "examLockUntil" IS NOT NULL
      `,
    "examHall.admin.extendAllLocks",
  );
  recordHallEvent({ examId, type: "TIME_EXTENDED", detail: { by: user.id, minutes, all: true, attempts: updated } });
  return { extended: updated, minutes };
};
