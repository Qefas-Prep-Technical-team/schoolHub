import { ExamAttemptStatus, ExamDeviceChangePolicy, ExamEntryMode, Prisma } from "@prisma/client";
import prisma, { withRetry } from "../../config/database";
import {
  autoSubmitExpiredAttemptService,
  submitExamAttemptService,
  submitSubjectPaperAttemptService,
} from "../exam/exam-attempt.service";
import { computeExpiryTime } from "../exam/exam-timer.util";
import {
  HallExam,
  getHallExam,
  getPaperSet,
  getSupervisedExamIdsForSchool,
  isExamLive,
  shuffleForAttempt,
} from "./hall-cache";
import {
  deviceHashesMatch,
  hashDeviceSecret,
  isValidDeviceSecret,
  newDeviceSecret,
  verifyAccessCode,
} from "./hall-crypto";
import { HALL_MESSAGES, HallError } from "./hall-errors";
import {
  LIMITS,
  clearWrongCodes,
  hitLimit,
  recordWrongCode,
  wrongCodeLockSeconds,
} from "./hall-limits";
import { EXAM_SESSION_GRACE_MS, examSessionExpiry, signExamSession } from "./exam-session";

/** Answers made before time ran out are accepted for this long after expiry (matches the existing grace). */
export const HALL_LATE_ANSWER_GRACE_MS = EXAM_SESSION_GRACE_MS;
/** The account lock outlives the attempt by this much; it ends on its own (it is a timestamp). */
const LOCK_GRACE_MS = 10 * 60 * 1000;
/** lastActivityAt is written at most this often per attempt. */
const ACTIVITY_WRITE_INTERVAL_MS = 2 * 60 * 1000;
/** Device-change requests left unanswered this long are treated as expired. */
const DEVICE_REQUEST_TTL_MS = 30 * 60 * 1000;
const MAX_BATCH_ANSWERS = 100;
const MAX_ANSWER_LENGTH = 10_000;

// ─── Small helpers ───────────────────────────────────────────────────────────

export const recordHallEvent = (event: {
  examId: string;
  type: string;
  studentId?: string | null;
  attemptId?: string | null;
  detail?: Prisma.InputJsonValue;
}) => {
  // Fire-and-forget: events are an audit trail and must never slow down or fail a student request.
  prisma.examHallEvent
    .create({
      data: {
        examId: event.examId,
        type: event.type,
        studentId: event.studentId ?? null,
        attemptId: event.attemptId ?? null,
        detail: event.detail,
      },
    })
    .catch((err) => console.error("[examHall] failed to record event", event.type, err?.message));
};

const enforceLimit = (key: string, max: number, windowMs: number) => {
  const result = hitLimit(key, max, windowMs);
  if (!result.allowed) {
    throw new HallError(429, "TOO_MANY_REQUESTS", "Too many attempts. Please wait a moment and try again.", {
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
};

const normalizeStudentCode = (raw: unknown): string => String(raw ?? "").trim().slice(0, 64);

const STUDENT_HALL_SELECT = {
  id: true,
  name: true,
  profileImage: true,
  schoolId: true,
  departmentId: true,
  isActive: true,
  examLockExamId: true,
  examLockUntil: true,
  classes: { select: { classId: true } },
} satisfies Prisma.StudentSelect;

type HallStudent = Prisma.StudentGetPayload<{ select: typeof STUDENT_HALL_SELECT }>;

/** Student by code (unique index). Codes are generated lower-case; an upper-cased entry is retried lower-cased. */
const findStudentByCode = async (code: string): Promise<HallStudent | null> => {
  if (!code) return null;
  const exact = await withRetry(
    () => prisma.student.findUnique({ where: { studentCode: code }, select: STUDENT_HALL_SELECT }),
    "examHall.findStudentByCode",
  );
  if (exact || code.toLowerCase() === code) return exact;
  return withRetry(
    () => prisma.student.findUnique({ where: { studentCode: code.toLowerCase() }, select: STUDENT_HALL_SELECT }),
    "examHall.findStudentByCode.lower",
  );
};

const firstName = (name: string) => (name || "").trim().split(/\s+/)[0] || "Student";

/** Same school / class / department rules as startExamAttemptService, without the curriculum lookup. */
const quickEligibility = (exam: HallExam, student: HallStudent): boolean => {
  if (exam.schoolId && student.schoolId !== exam.schoolId) return false;
  if (exam.classId && student.classes.length > 0 && !student.classes.some((c) => c.classId === exam.classId)) {
    return false;
  }
  if (exam.departmentIds.length > 0 && student.departmentId && !exam.departmentIds.includes(student.departmentId)) {
    return false;
  }
  return true;
};

/** Full eligibility check, mirroring startExamAttemptService (exam-attempt.service.ts). */
const assertEligible = async (exam: HallExam, student: HallStudent) => {
  if (exam.schoolId && student.schoolId !== exam.schoolId) {
    throw new HallError(403, "NOT_ELIGIBLE", "This exam belongs to another school.");
  }
  if (exam.classId && student.classes.length > 0 && !student.classes.some((c) => c.classId === exam.classId)) {
    throw new HallError(403, "NOT_ELIGIBLE", "This exam is not designated for your class.");
  }
  const hasNoDepartments = exam.departmentIds.length === 0;
  if (!exam.classId && hasNoDepartments && student.departmentId) {
    const subjectIds = [exam.subjectId, ...exam.papers.map((p) => p.subjectId)].filter(Boolean) as string[];
    if (subjectIds.length > 0) {
      const match = await withRetry(
        () =>
          prisma.departmentSubject.findFirst({
            where: { departmentId: student.departmentId!, subjectId: { in: subjectIds } },
            select: { subjectId: true },
          }),
        "examHall.assertEligible.departmentSubject",
      );
      if (!match) {
        throw new HallError(403, "NOT_ELIGIBLE", "This exam is not available for your department.");
      }
    }
  } else if (!hasNoDepartments && student.departmentId && !exam.departmentIds.includes(student.departmentId)) {
    throw new HallError(403, "NOT_ELIGIBLE", "This exam is not available for your department.");
  }
};

const lockUntilFor = (expiresAt: Date | null, exam: HallExam) =>
  new Date((expiresAt ?? exam.endDate ?? new Date(Date.now() + 12 * 3600_000)).getTime() + LOCK_GRACE_MS);

const sessionPayload = (args: {
  exam: HallExam;
  studentId: string;
  attemptId: string;
  deviceHash: string;
  expiresAt: Date | null;
  issuedDeviceSecret?: string;
  resumed: boolean;
}) => {
  const sessionExpiresAt = examSessionExpiry(args.expiresAt, args.exam.endDate);
  return {
    examId: args.exam.id,
    attemptId: args.attemptId,
    expiresAt: args.expiresAt ? args.expiresAt.toISOString() : null,
    serverNow: new Date().toISOString(),
    resumed: args.resumed,
    examSession: signExamSession({
      studentId: args.studentId,
      examId: args.exam.id,
      attemptId: args.attemptId,
      deviceHash: args.deviceHash,
      expiresAt: sessionExpiresAt,
    }),
    sessionExpiresAt: sessionExpiresAt.toISOString(),
    ...(args.issuedDeviceSecret ? { deviceSecret: args.issuedDeviceSecret } : {}),
  };
};

const isPastGrace = (expiresAt: Date | null, nowMs = Date.now()) =>
  !!expiresAt && nowMs > expiresAt.getTime() + HALL_LATE_ANSWER_GRACE_MS;

// ─── Identify ────────────────────────────────────────────────────────────────

export const identifyStudentService = async (args: {
  studentCode: unknown;
  ip: string;
  loggedIn: { userId: string; userType: string } | null;
}) => {
  const code = normalizeStudentCode(args.studentCode);
  enforceLimit(`ip:${args.ip}`, LIMITS.ipMax, LIMITS.ipWindowMs);
  enforceLimit(`identify:${code.toLowerCase()}`, LIMITS.identifyPerCodeMax, LIMITS.codeWindowMs);

  const student = await findStudentByCode(code);

  if (args.loggedIn?.userType === "STUDENT" && student && student.id !== args.loggedIn.userId) {
    throw new HallError(403, "STUDENT_CODE_MISMATCH", HALL_MESSAGES.codeMismatch);
  }
  // Same answer for unknown codes and for students with nothing live, so codes cannot be enumerated.
  const notFound = () => new HallError(404, "NO_LIVE_EXAM", HALL_MESSAGES.noLiveExam);
  if (!student || student.isActive === false || !student.schoolId) throw notFound();

  const examIds = await getSupervisedExamIdsForSchool(student.schoolId);
  const exams = (await Promise.all(examIds.map((id) => getHallExam(id)))).filter(
    (e): e is HallExam => !!e && e.requiresAccessCode && quickEligibility(e, student),
  );
  if (exams.length === 0) throw notFound();

  const attempts = await withRetry(
    () =>
      prisma.examAttempt.findMany({
        where: { studentId: student.id, examId: { in: exams.map((e) => e.id) } },
        select: { examId: true, status: true },
      }),
    "examHall.identify.attempts",
  );
  const statusByExam = new Map(attempts.map((a) => [a.examId, a.status]));
  const now = Date.now();

  return {
    firstName: firstName(student.name),
    photoUrl: student.profileImage || null,
    liveExams: exams.map((e) => {
      const status = statusByExam.get(e.id);
      return {
        id: e.id,
        title: e.title,
        category: e.category,
        className: e.className,
        durationMinutes: e.effectiveDurationMinutes || null,
        startsAt: e.startDate ? e.startDate.toISOString() : null,
        endsAt: e.endDate ? e.endDate.toISOString() : null,
        isLive: isExamLive(e, now),
        attemptStatus: status ?? null,
        alreadyTaken: status === ExamAttemptStatus.SUBMITTED || status === ExamAttemptStatus.SCORED,
        papers: e.papers.map((p) => ({
          id: p.id,
          title: p.title || p.subjectName || "Paper",
          durationMinutes: p.durationMinutes,
          questionCount: p.questionCount,
        })),
      };
    }),
  };
};

// ─── Enter ───────────────────────────────────────────────────────────────────

export const enterExamService = async (args: {
  examId: string;
  studentCode: unknown;
  accessCode: unknown;
  deviceSecret: unknown;
  ip: string;
  userAgent: string;
  loggedIn: { userId: string; userType: string } | null;
}) => {
  const code = normalizeStudentCode(args.studentCode);
  const codeKey = code.toLowerCase();
  enforceLimit(`ip:${args.ip}`, LIMITS.ipMax, LIMITS.ipWindowMs);
  enforceLimit(`enter:${args.examId}:${codeKey}`, LIMITS.enterPerCodeMax, LIMITS.codeWindowMs);

  const lockSeconds = wrongCodeLockSeconds(args.examId, codeKey);
  if (lockSeconds > 0) {
    throw new HallError(429, "ACCESS_CODE_LOCKED", HALL_MESSAGES.locked, { retryAfterSeconds: lockSeconds });
  }

  const exam = await getHallExam(args.examId);
  if (!exam || !exam.requiresAccessCode) {
    throw new HallError(404, "NOT_SUPERVISED", "This exam does not use an access code.");
  }
  const now = Date.now();
  if (!isExamLive(exam, now)) {
    if (exam.startDate && exam.startDate.getTime() > now) {
      throw new HallError(409, "EXAM_NOT_STARTED", `This exam starts at ${exam.startDate.toISOString()}.`, {
        startsAt: exam.startDate.toISOString(),
      });
    }
    throw new HallError(409, "EXAM_NOT_LIVE", "This exam is not open right now.");
  }

  const student = await findStudentByCode(code);
  if (!student || student.isActive === false) {
    throw new HallError(404, "NO_LIVE_EXAM", HALL_MESSAGES.noLiveExam);
  }
  if (args.loggedIn?.userType === "STUDENT" && args.loggedIn.userId !== student.id) {
    throw new HallError(403, "STUDENT_CODE_MISMATCH", HALL_MESSAGES.codeMismatch);
  }
  await assertEligible(exam, student);

  if (!exam.accessCodeSecret || !verifyAccessCode(exam.accessCodeSecret, String(args.accessCode ?? ""), now)) {
    const { count, justLocked } = recordWrongCode(exam.id, codeKey);
    if (justLocked) {
      recordHallEvent({
        examId: exam.id,
        studentId: student.id,
        type: "WRONG_CODE_LOCKOUT",
        detail: { wrongCodeCount: count, ip: args.ip },
      });
      throw new HallError(429, "ACCESS_CODE_LOCKED", HALL_MESSAGES.locked, { retryAfterSeconds: 300 });
    }
    throw new HallError(400, "WRONG_ACCESS_CODE", HALL_MESSAGES.wrongCode, {
      attemptsLeft: Math.max(0, 5 - count),
    });
  }

  // Device identity: keep the device's existing secret, or issue one.
  let issuedDeviceSecret: string | undefined;
  let deviceSecret = isValidDeviceSecret(args.deviceSecret) ? args.deviceSecret : null;
  if (!deviceSecret) {
    deviceSecret = newDeviceSecret();
    issuedDeviceSecret = deviceSecret;
  }
  const deviceHash = hashDeviceSecret(deviceSecret);

  let existing = await withRetry(
    () =>
      prisma.examAttempt.findUnique({
        where: { examId_studentId: { examId: exam.id, studentId: student.id } },
        select: { id: true, status: true, expiresAt: true, deviceTokenHash: true, entryMode: true },
      }),
    "examHall.enter.existing",
  );

  if (!existing) {
    const startedAt = new Date();
    const expiresAt = computeExpiryTime({
      startedAt,
      durationMinutes: exam.effectiveDurationMinutes > 0 ? exam.effectiveDurationMinutes : null,
    });
    try {
      const created = await withRetry(
        () =>
          prisma.$transaction([
            prisma.examAttempt.create({
              data: {
                examId: exam.id,
                studentId: student.id,
                entryMode: ExamEntryMode.HALL,
                deviceTokenHash: deviceHash,
                deviceId: args.userAgent.slice(0, 120) || null,
                totalMarks: exam.totalMarks,
                startedAt,
                expiresAt,
                lastActivityAt: startedAt,
                status: ExamAttemptStatus.IN_PROGRESS,
                subjectExamAttempts: {
                  create: exam.papers.map((p) => ({ subjectPaperId: p.id, totalMarks: p.totalMarks })),
                },
              },
              select: { id: true, expiresAt: true },
            }),
            prisma.student.update({
              where: { id: student.id },
              data: { examLockExamId: exam.id, examLockUntil: lockUntilFor(expiresAt, exam) },
              select: { id: true },
            }),
          ]),
        "examHall.enter.create",
      );
      const attempt = created[0];
      clearWrongCodes(exam.id, codeKey);
      recordHallEvent({ examId: exam.id, studentId: student.id, attemptId: attempt.id, type: "ENTERED", detail: { ip: args.ip } });
      return sessionPayload({
        exam,
        studentId: student.id,
        attemptId: attempt.id,
        deviceHash,
        expiresAt: attempt.expiresAt,
        issuedDeviceSecret,
        resumed: false,
      });
    } catch (error) {
      // Two entries racing (double tap, retried request): the other one created the attempt.
      if ((error as { code?: string })?.code !== "P2002") throw error;
      existing = await withRetry(
        () =>
          prisma.examAttempt.findUnique({
            where: { examId_studentId: { examId: exam.id, studentId: student.id } },
            select: { id: true, status: true, expiresAt: true, deviceTokenHash: true, entryMode: true },
          }),
        "examHall.enter.existingAfterRace",
      );
      if (!existing) throw error;
    }
  }

  // No retakes in Hall Mode.
  if (existing.status === ExamAttemptStatus.SUBMITTED || existing.status === ExamAttemptStatus.SCORED) {
    throw new HallError(409, "ALREADY_TAKEN", HALL_MESSAGES.alreadyTaken);
  }
  if (isPastGrace(existing.expiresAt, now)) {
    await autoSubmitExpiredAttemptService({ examId: exam.id, studentId: student.id }).catch(() => undefined);
    throw new HallError(409, "ALREADY_TAKEN", HALL_MESSAGES.alreadyTaken);
  }

  const sameDevice = deviceHashesMatch(existing.deviceTokenHash, deviceHash);
  const unbound = !existing.deviceTokenHash;

  if (!sameDevice && !unbound) {
    if (exam.deviceChangePolicy === ExamDeviceChangePolicy.AUTO_SUBMIT) {
      await submitExamAttemptService({ examId: exam.id, studentId: student.id });
      recordHallEvent({
        examId: exam.id,
        studentId: student.id,
        attemptId: existing.id,
        type: "AUTO_SUBMITTED_DEVICE",
        detail: { ip: args.ip, deviceLabel: args.userAgent.slice(0, 120) },
      });
      throw new HallError(
        409,
        "EXAM_SUBMITTED_DEVICE_SWITCH",
        "This exam was started on another device, so it has been submitted.",
      );
    }

    // BLOCK (default): record a request the invigilator can approve from the Hall Screen.
    const pending = await withRetry(
      () =>
        prisma.examDeviceChangeRequest.findFirst({
          where: { attemptId: existing!.id, deviceTokenHash: deviceHash, status: "PENDING" },
          select: { id: true },
        }),
      "examHall.enter.pendingRequest",
    );
    const request =
      pending ??
      (await withRetry(
        () =>
          prisma.examDeviceChangeRequest.create({
            data: {
              attemptId: existing!.id,
              examId: exam.id,
              deviceTokenHash: deviceHash,
              deviceLabel: args.userAgent.slice(0, 160) || null,
              ipAddress: args.ip.slice(0, 64),
            },
            select: { id: true },
          }),
        "examHall.enter.createRequest",
      ));
    if (!pending) {
      recordHallEvent({ examId: exam.id, studentId: student.id, attemptId: existing.id, type: "DEVICE_BLOCKED", detail: { ip: args.ip } });
    }
    clearWrongCodes(exam.id, codeKey);
    throw new HallError(409, "EXAM_ON_OTHER_DEVICE", HALL_MESSAGES.otherDevice, {
      requestId: request.id,
      ...(issuedDeviceSecret ? { deviceSecret: issuedDeviceSecret } : {}),
    });
  }

  // Resume on this device (or bind an attempt started before supervision was turned on).
  const lockUntil = lockUntilFor(existing.expiresAt, exam);
  const writes: Prisma.PrismaPromise<unknown>[] = [];
  if (unbound || existing.entryMode !== ExamEntryMode.HALL || existing.status === ExamAttemptStatus.EXPIRED) {
    writes.push(
      prisma.examAttempt.update({
        where: { id: existing.id },
        data: {
          entryMode: ExamEntryMode.HALL,
          deviceTokenHash: deviceHash,
          status: ExamAttemptStatus.IN_PROGRESS,
          lastActivityAt: new Date(),
        },
        select: { id: true },
      }),
    );
  }
  if (
    student.examLockExamId !== exam.id ||
    !student.examLockUntil ||
    student.examLockUntil.getTime() !== lockUntil.getTime()
  ) {
    writes.push(
      prisma.student.update({
        where: { id: student.id },
        data: { examLockExamId: exam.id, examLockUntil: lockUntil },
        select: { id: true },
      }),
    );
  }
  if (writes.length > 0) {
    await withRetry(() => prisma.$transaction(writes), "examHall.enter.resume");
  }

  clearWrongCodes(exam.id, codeKey);
  recordHallEvent({ examId: exam.id, studentId: student.id, attemptId: existing.id, type: "RESUMED", detail: { ip: args.ip } });
  return sessionPayload({
    exam,
    studentId: student.id,
    attemptId: existing.id,
    deviceHash,
    expiresAt: existing.expiresAt,
    issuedDeviceSecret,
    resumed: true,
  });
};

// ─── Resume (no access code) ─────────────────────────────────────────────────

/**
 * Re-issues an exam session for the device that holds the attempt: after the session token
 * expired (time extended), or after an approved device move. The previous token is only used
 * to know which attempt to look at; the device secret is what proves it is the right device.
 */
export const resumeSessionService = async (args: {
  previousSession: { studentId: string; examId: string; attemptId: string } | null;
  deviceHash: string | null;
}) => {
  if (!args.previousSession || !args.deviceHash) {
    throw new HallError(404, "NO_EXAM_SESSION", "No exam in progress on this device.");
  }
  const attempt = await withRetry(
    () =>
      prisma.examAttempt.findUnique({
        where: { id: args.previousSession!.attemptId },
        select: { id: true, examId: true, studentId: true, status: true, expiresAt: true, deviceTokenHash: true },
      }),
    "examHall.resume.attempt",
  );
  if (
    !attempt ||
    attempt.studentId !== args.previousSession.studentId ||
    attempt.examId !== args.previousSession.examId
  ) {
    throw new HallError(404, "NO_EXAM_SESSION", "No exam in progress on this device.");
  }
  if (attempt.status === ExamAttemptStatus.SUBMITTED || attempt.status === ExamAttemptStatus.SCORED) {
    throw new HallError(409, "ALREADY_SUBMITTED", "This exam has been submitted.", { examId: attempt.examId });
  }
  if (!deviceHashesMatch(attempt.deviceTokenHash, args.deviceHash)) {
    throw new HallError(409, "DEVICE_MOVED", "This exam was moved to another device.", { examId: attempt.examId });
  }
  if (isPastGrace(attempt.expiresAt)) {
    await autoSubmitExpiredAttemptService({ examId: attempt.examId, studentId: attempt.studentId }).catch(() => undefined);
    throw new HallError(409, "ALREADY_SUBMITTED", "Time is up and this exam has been submitted.", { examId: attempt.examId });
  }
  const exam = await getHallExam(attempt.examId);
  if (!exam) throw new HallError(404, "NO_EXAM_SESSION", "No exam in progress on this device.");
  return sessionPayload({
    exam,
    studentId: attempt.studentId,
    attemptId: attempt.id,
    deviceHash: args.deviceHash,
    expiresAt: attempt.expiresAt,
    resumed: true,
  });
};

// ─── Device-change wait screen ───────────────────────────────────────────────

export const deviceChangeStatusService = async (args: {
  examId: string;
  requestId: string;
  deviceHash: string | null;
  ip: string;
}) => {
  enforceLimit(`poll:${args.ip}:${args.requestId}`, LIMITS.pollMax, LIMITS.pollWindowMs);
  if (!args.deviceHash) throw new HallError(404, "REQUEST_NOT_FOUND", "Request not found.");

  const request = await withRetry(
    () =>
      prisma.examDeviceChangeRequest.findUnique({
        where: { id: args.requestId },
        select: {
          id: true,
          examId: true,
          status: true,
          createdAt: true,
          deviceTokenHash: true,
          attempt: { select: { id: true, studentId: true, status: true, expiresAt: true, deviceTokenHash: true } },
        },
      }),
    "examHall.deviceChange.status",
  );
  if (!request || request.examId !== args.examId || !deviceHashesMatch(request.deviceTokenHash, args.deviceHash)) {
    throw new HallError(404, "REQUEST_NOT_FOUND", "Request not found.");
  }

  const attempt = request.attempt;
  if (attempt.status === ExamAttemptStatus.SUBMITTED || attempt.status === ExamAttemptStatus.SCORED) {
    return { status: "SUBMITTED" as const };
  }
  if (request.status === "PENDING") {
    if (Date.now() - request.createdAt.getTime() > DEVICE_REQUEST_TTL_MS) {
      await prisma.examDeviceChangeRequest
        .update({ where: { id: request.id }, data: { status: "EXPIRED", resolvedAt: new Date() } })
        .catch(() => undefined);
      return { status: "EXPIRED" as const };
    }
    return { status: "PENDING" as const };
  }
  if (request.status === "APPROVED" && deviceHashesMatch(attempt.deviceTokenHash, args.deviceHash)) {
    const exam = await getHallExam(request.examId);
    if (!exam) throw new HallError(404, "REQUEST_NOT_FOUND", "Request not found.");
    return {
      status: "APPROVED" as const,
      ...sessionPayload({
        exam,
        studentId: attempt.studentId,
        attemptId: attempt.id,
        deviceHash: args.deviceHash,
        expiresAt: attempt.expiresAt,
        resumed: true,
      }),
    };
  }
  return { status: request.status === "APPROVED" ? ("EXPIRED" as const) : request.status };
};

// ─── Exam-session endpoints ──────────────────────────────────────────────────

export interface ExamSessionArgs {
  studentId: string;
  examId: string;
  attemptId: string;
  deviceHash: string;
}

export const getHallPaperSetService = async (session: ExamSessionArgs) => {
  const [exam, set] = await Promise.all([getHallExam(session.examId), getPaperSet(session.examId)]);
  if (!exam) throw new HallError(404, "EXAM_NOT_FOUND", "Exam not found.");
  const papers = set.papers.map((p) => ({
    ...p,
    questions: exam.shuffleQuestions
      ? shuffleForAttempt(p.questions, `${session.attemptId}:${p.id}:${session.studentId}`)
      : p.questions,
  }));
  return {
    exam: {
      id: exam.id,
      title: exam.title,
      category: exam.category,
      className: exam.className,
      durationMinutes: exam.effectiveDurationMinutes || null,
      startDate: exam.startDate,
      endDate: exam.endDate,
      deviceChangePolicy: exam.deviceChangePolicy,
    },
    papers,
  };
};

/** Attempt state and saved answers (no questions). */
export const getHallAttemptService = async (session: ExamSessionArgs) => {
  const attempt = await withRetry(
    () =>
      prisma.examAttempt.findUnique({
        where: { id: session.attemptId },
        select: {
          id: true,
          examId: true,
          studentId: true,
          status: true,
          startedAt: true,
          expiresAt: true,
          deviceTokenHash: true,
          subjectExamAttempts: {
            select: {
              id: true,
              subjectPaperId: true,
              submittedAt: true,
              answers: { select: { questionId: true, answer: true } },
            },
          },
        },
      }),
    "examHall.attempt",
  );
  if (!attempt || attempt.studentId !== session.studentId || attempt.examId !== session.examId) {
    throw new HallError(404, "ATTEMPT_NOT_FOUND", "Exam attempt not found.");
  }
  if (!deviceHashesMatch(attempt.deviceTokenHash, session.deviceHash)) {
    throw new HallError(409, "DEVICE_MOVED", "This exam was moved to another device.");
  }
  let status = attempt.status;
  if (status !== ExamAttemptStatus.SUBMITTED && status !== ExamAttemptStatus.SCORED && isPastGrace(attempt.expiresAt)) {
    await autoSubmitExpiredAttemptService({ examId: attempt.examId, studentId: attempt.studentId }).catch(() => undefined);
    status = ExamAttemptStatus.SCORED;
  }
  const now = Date.now();
  return {
    attemptId: attempt.id,
    examId: attempt.examId,
    studentId: attempt.studentId,
    status,
    startedAt: attempt.startedAt.toISOString(),
    expiresAt: attempt.expiresAt ? attempt.expiresAt.toISOString() : null,
    serverNow: new Date(now).toISOString(),
    remainingSeconds: attempt.expiresAt ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - now) / 1000)) : null,
    subjectAttempts: attempt.subjectExamAttempts,
  };
};

type BatchAnswer = { subjectPaperId?: unknown; questionId?: unknown; answer?: unknown; clientSavedAt?: unknown };

/**
 * Batched answer saves: one attempt read + one INSERT ... ON CONFLICT for the whole batch
 * (docs/EXAM_HALL_MODE.md, 10.2). After expiry, only answers stamped before expiry are kept,
 * for up to HALL_LATE_ANSWER_GRACE_MS.
 */
export const saveHallAnswersBatchService = async (session: ExamSessionArgs, rawAnswers: unknown) => {
  if (!Array.isArray(rawAnswers)) throw new HallError(400, "INVALID_BODY", "answers must be an array.");
  if (rawAnswers.length > MAX_BATCH_ANSWERS) {
    throw new HallError(400, "INVALID_BODY", `Send at most ${MAX_BATCH_ANSWERS} answers per request.`);
  }

  const rows = await withRetry(
    () =>
      prisma.$queryRaw<
        Array<{
          id: string;
          studentId: string;
          status: string;
          expiresAt: Date | null;
          deviceTokenHash: string | null;
          lastActivityAt: Date | null;
          papers: Array<{ id: string; paperId: string }>;
        }>
      >`
        SELECT ea."id", ea."studentId", ea."status"::text AS "status", ea."expiresAt",
               ea."deviceTokenHash", ea."lastActivityAt",
               COALESCE(
                 json_agg(json_build_object('id', sea."id", 'paperId', sea."subjectPaperId"))
                   FILTER (WHERE sea."id" IS NOT NULL),
                 '[]'::json
               ) AS "papers"
        FROM "exam_attempts" ea
        LEFT JOIN "subject_exam_attempts" sea ON sea."examAttemptId" = ea."id"
        WHERE ea."id" = ${session.attemptId}
        GROUP BY ea."id"
      `,
    "examHall.batch.attempt",
  );
  const attempt = rows[0];
  if (!attempt || attempt.studentId !== session.studentId) {
    throw new HallError(404, "ATTEMPT_NOT_FOUND", "Exam attempt not found.");
  }
  if (!deviceHashesMatch(attempt.deviceTokenHash, session.deviceHash)) {
    throw new HallError(409, "DEVICE_MOVED", "This exam was moved to another device.");
  }
  if (attempt.status === "SUBMITTED" || attempt.status === "SCORED") {
    throw new HallError(409, "ALREADY_SUBMITTED", "This exam has already been submitted.");
  }
  const now = Date.now();
  const expiresMs = attempt.expiresAt ? new Date(attempt.expiresAt).getTime() : null;
  if (expiresMs !== null && now > expiresMs + HALL_LATE_ANSWER_GRACE_MS) {
    throw new HallError(409, "TIME_UP", "Time is up for this exam.");
  }
  const lateMode = expiresMs !== null && now > expiresMs;

  const paperSet = await getPaperSet(session.examId);
  const subjectAttemptByPaper = new Map(attempt.papers.map((p) => [p.paperId, p.id]));

  // Last write wins per question inside a batch (ON CONFLICT cannot touch a row twice in one statement).
  const byQuestion = new Map<string, { subjectAttemptId: string; questionId: string; answer: string }>();
  let rejected = 0;
  for (const item of rawAnswers as BatchAnswer[]) {
    const questionId = typeof item?.questionId === "string" ? item.questionId : "";
    const subjectPaperId = typeof item?.subjectPaperId === "string" ? item.subjectPaperId : "";
    const answer = typeof item?.answer === "string" ? item.answer.slice(0, MAX_ANSWER_LENGTH) : null;
    const ownerPaper = paperSet.questionPaper.get(questionId);
    const subjectAttemptId = subjectAttemptByPaper.get(subjectPaperId);
    if (!questionId || answer === null || !ownerPaper || ownerPaper !== subjectPaperId || !subjectAttemptId) {
      rejected++;
      continue;
    }
    if (lateMode) {
      const stamped = typeof item.clientSavedAt === "string" ? Date.parse(item.clientSavedAt) : NaN;
      if (!Number.isFinite(stamped) || stamped > expiresMs!) {
        rejected++;
        continue;
      }
    }
    byQuestion.set(questionId, { subjectAttemptId, questionId, answer });
  }

  const answers = Array.from(byQuestion.values());
  if (answers.length > 0) {
    const values = Prisma.join(
      answers.map(
        (a) => Prisma.sql`(gen_random_uuid()::text, ${a.subjectAttemptId}, ${a.questionId}, ${a.answer}, NOW(), NOW())`,
      ),
    );
    await withRetry(
      () =>
        prisma.$executeRaw`
          INSERT INTO "subject_exam_answers" ("id", "subjectExamAttemptId", "questionId", "answer", "createdAt", "updatedAt")
          VALUES ${values}
          ON CONFLICT ("subjectExamAttemptId", "questionId")
          DO UPDATE SET "answer" = EXCLUDED."answer", "updatedAt" = NOW()
        `,
      "examHall.batch.upsert",
    );
  }

  const lastActivity = attempt.lastActivityAt ? new Date(attempt.lastActivityAt).getTime() : 0;
  if (now - lastActivity > ACTIVITY_WRITE_INTERVAL_MS) {
    prisma.$executeRaw`
      UPDATE "exam_attempts" SET "lastActivityAt" = NOW(), "updatedAt" = NOW() WHERE "id" = ${attempt.id}
    `.catch(() => undefined);
  }

  return {
    saved: answers.length,
    rejected,
    serverNow: new Date(now).toISOString(),
    // Lets the client pick up time extensions without polling.
    expiresAt: attempt.expiresAt ? new Date(attempt.expiresAt).toISOString() : null,
  };
};

/** Light check used before paper/final submit: right device, not past the grace window. */
const loadActiveHallAttempt = async (session: ExamSessionArgs) => {
  const attempt = await withRetry(
    () =>
      prisma.examAttempt.findUnique({
        where: { id: session.attemptId },
        select: { id: true, examId: true, studentId: true, status: true, expiresAt: true, deviceTokenHash: true },
      }),
    "examHall.activeAttempt",
  );
  if (!attempt || attempt.studentId !== session.studentId || attempt.examId !== session.examId) {
    throw new HallError(404, "ATTEMPT_NOT_FOUND", "Exam attempt not found.");
  }
  if (!deviceHashesMatch(attempt.deviceTokenHash, session.deviceHash)) {
    throw new HallError(409, "DEVICE_MOVED", "This exam was moved to another device.");
  }
  return attempt;
};

export const submitHallPaperService = async (session: ExamSessionArgs, paperId: string) => {
  const attempt = await loadActiveHallAttempt(session);
  if (attempt.status === ExamAttemptStatus.SUBMITTED || attempt.status === ExamAttemptStatus.SCORED) {
    return { alreadySubmitted: true };
  }
  await submitSubjectPaperAttemptService({ examId: session.examId, studentId: session.studentId, subjectPaperId: paperId });
  return { alreadySubmitted: false };
};

/** Idempotent final submit: a repeated submit returns the already-submitted state. */
export const submitHallAttemptService = async (session: ExamSessionArgs, rawAnswers: unknown) => {
  const attempt = await loadActiveHallAttempt(session);
  if (attempt.status === ExamAttemptStatus.SUBMITTED || attempt.status === ExamAttemptStatus.SCORED) {
    return { examId: attempt.examId, attemptId: attempt.id, status: attempt.status, alreadySubmitted: true };
  }

  const pastGrace = isPastGrace(attempt.expiresAt);
  const paperSet = await getPaperSet(session.examId);
  const answers = !pastGrace && Array.isArray(rawAnswers)
    ? (rawAnswers as BatchAnswer[])
        .filter(
          (a) =>
            typeof a?.questionId === "string" &&
            typeof a?.subjectPaperId === "string" &&
            typeof a?.answer === "string" &&
            paperSet.questionPaper.get(a.questionId) === a.subjectPaperId,
        )
        .slice(0, 2_000)
        .map((a) => ({
          subjectPaperId: a.subjectPaperId as string,
          questionId: a.questionId as string,
          answer: (a.answer as string).slice(0, MAX_ANSWER_LENGTH),
        }))
    : undefined;

  const result = await submitExamAttemptService({
    examId: session.examId,
    studentId: session.studentId,
    answers,
  });
  return { examId: result.examId, attemptId: result.id, status: result.status, alreadySubmitted: false };
};

// ─── Logged-in student: live supervised exams not yet finished ───────────────

export const liveExamsForStudentService = async (studentId: string) => {
  const student = await withRetry(
    () => prisma.student.findUnique({ where: { id: studentId }, select: STUDENT_HALL_SELECT }),
    "examHall.liveForMe.student",
  );
  if (!student?.schoolId) return { liveExams: [], lock: null };

  const examIds = await getSupervisedExamIdsForSchool(student.schoolId);
  const now = Date.now();
  const exams = (await Promise.all(examIds.map((id) => getHallExam(id)))).filter(
    (e): e is HallExam => !!e && e.requiresAccessCode && isExamLive(e, now) && quickEligibility(e, student),
  );
  const attempts = exams.length
    ? await withRetry(
        () =>
          prisma.examAttempt.findMany({
            where: { studentId, examId: { in: exams.map((e) => e.id) } },
            select: { examId: true, status: true },
          }),
        "examHall.liveForMe.attempts",
      )
    : [];
  const statusByExam = new Map(attempts.map((a) => [a.examId, a.status]));

  const lockActive = !!student.examLockUntil && student.examLockUntil.getTime() > now && !!student.examLockExamId;
  return {
    lock: lockActive ? { examId: student.examLockExamId, until: student.examLockUntil!.toISOString() } : null,
    liveExams: exams
      .filter((e) => {
        const s = statusByExam.get(e.id);
        return s !== ExamAttemptStatus.SUBMITTED && s !== ExamAttemptStatus.SCORED;
      })
      .map((e) => ({
        id: e.id,
        title: e.title,
        className: e.className,
        endsAt: e.endDate ? e.endDate.toISOString() : null,
        inProgress: statusByExam.get(e.id) === ExamAttemptStatus.IN_PROGRESS,
      })),
  };
};
