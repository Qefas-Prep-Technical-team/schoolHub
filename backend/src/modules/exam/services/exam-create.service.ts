import {
  AssessmentCreationMode,
  AssessmentScope,
  ExamCategory,
  ExamMode,
  Term,
  UserRole,
} from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import { enforceExamLimit } from "../../subscription/quota.helpers";
import { createNotification } from "../../notification/notification.service";
import type { CreateExamValidatedBody } from "../schemas/exam-create.schemas";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

function parseOptionalDate(value?: string | null, fieldLabel?: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    const err = new Error(`Invalid date provided for ${fieldLabel || "date field"}.`);
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  return parsed;
}

export interface CreateExamActorContext {
  userId: string;
  userType: UserRole;
  userSchoolId?: string;
}

export async function createExamWithValidationService(
  body: CreateExamValidatedBody,
  actor: CreateExamActorContext
) {
  // 1. Resolve a valid schoolId (never allow placeholder "default-tenant-id")
  let resolvedSchoolId: string | null = null;
  const candidateSchoolId =
    body.schoolId && body.schoolId !== "default-tenant-id"
      ? body.schoolId
      : actor.userSchoolId && actor.userSchoolId !== "default-tenant-id"
        ? actor.userSchoolId
        : null;

  if (body.scope !== "PERSONAL") {
    if (isValidUuid(candidateSchoolId)) {
      const existingSchool = await withRetry(
        () =>
          prisma.school.findUnique({
            where: { id: candidateSchoolId },
            select: { id: true },
          }),
        "createExam_verifySchool"
      );
      if (existingSchool) {
        resolvedSchoolId = existingSchool.id;
      }
    }

    // Fallback for admins whose frontend omitted or sent a stale schoolId
    if (!resolvedSchoolId && actor.userType === UserRole.ADMIN) {
      const adminLink = await withRetry(
        () =>
          prisma.schoolAdmin.findFirst({
            where: { adminId: actor.userId, active: true },
            select: { schoolId: true },
            orderBy: { createdAt: "desc" },
          }),
        "createExam_resolveAdminSchool"
      );
      if (adminLink?.schoolId) {
        resolvedSchoolId = adminLink.schoolId;
      }
    }
  }

  // 2. Enforce subscription exam quota when linked to a school
  if (resolvedSchoolId) {
    await enforceExamLimit(resolvedSchoolId);
  }

  // 3. Resolve a valid teacherId (prevent Admin user.id from violating Exam_teacherId_fkey!)
  let resolvedTeacherId: string | null = null;
  if (actor.userType === UserRole.TEACHER) {
    resolvedTeacherId = actor.userId;
  } else if (isValidUuid(body.teacherId) && body.teacherId !== actor.userId) {
    const teacherExists = await withRetry(
      () =>
        prisma.teacher.findUnique({
          where: { id: body.teacherId as string },
          select: { id: true },
        }),
      "createExam_verifyTeacher"
    );
    if (teacherExists) {
      resolvedTeacherId = teacherExists.id;
    }
  }

  // 4. Verify optional relational FKs so invalid/stale IDs never trigger a Prisma 500
  let resolvedClassId: string | null = null;
  if (isValidUuid(body.classId)) {
    const cls = await withRetry(
      () =>
        prisma.class.findUnique({
          where: { id: body.classId as string },
          select: { id: true },
        }),
      "createExam_verifyClass"
    );
    resolvedClassId = cls?.id || null;
  }

  let resolvedSessionId: string | null = null;
  if (isValidUuid(body.sessionId)) {
    const session = await withRetry(
      () =>
        prisma.session.findUnique({
          where: { id: body.sessionId as string },
          select: { id: true },
        }),
      "createExam_verifySession"
    );
    resolvedSessionId = session?.id || null;
  }

  let resolvedSubjectId: string | null = null;
  if (isValidUuid(body.subjectId)) {
    const subject = await withRetry(
      () =>
        prisma.subject.findUnique({
          where: { id: body.subjectId as string },
          select: { id: true },
        }),
      "createExam_verifySubject"
    );
    resolvedSubjectId = subject?.id || null;
  }

  const uniqueDepartmentIds = Array.from(
    new Set((body.departmentIds || []).filter((id) => isValidUuid(id)))
  );
  let validDepartmentIds: string[] = [];
  if (uniqueDepartmentIds.length > 0) {
    const existingDepartments = await withRetry(
      () =>
        prisma.department.findMany({
          where: { id: { in: uniqueDepartmentIds } },
          select: { id: true },
        }),
      "createExam_verifyDepartments"
    );
    validDepartmentIds = existingDepartments.map((d) => d.id);
  }

  const startDate = parseOptionalDate(body.startDate, "startDate");
  const endDate = parseOptionalDate(body.endDate, "endDate");
  const resultReleaseAt = parseOptionalDate(body.resultReleaseAt, "resultReleaseAt");

  console.log("LOG: [createExamWithValidationService] Creating exam:", {
    title: body.title,
    scope: body.scope,
    schoolId: resolvedSchoolId,
    teacherId: resolvedTeacherId,
    classId: resolvedClassId,
  });

  const exam = await withRetry(
    () =>
      prisma.exam.create({
        data: {
          title: body.title,
          description: body.description || null,
          scope: body.scope as AssessmentScope,
          category: (body.category || "EXAM") as ExamCategory,
          creationMode: (body.creationMode || "MANUAL") as AssessmentCreationMode,
          mode: (body.mode || "SINGLE_SUBJECT") as ExamMode,
          schoolId: resolvedSchoolId,
          classId: resolvedClassId,
          sessionId: resolvedSessionId,
          durationMinutes: body.durationMinutes ?? null,
          aiPrompt: body.aiPrompt || null,
          instructions: body.instructions || null,
          startDate,
          allowImmediateResult:
            body.allowImmediateResult !== undefined ? body.allowImmediateResult : true,
          allowQuestionReview:
            body.allowQuestionReview !== undefined ? body.allowQuestionReview : true,
          resultReleaseAt,
          endDate,
          term: (body.term as Term) || null,
          teacherId: resolvedTeacherId,
          subjectId: resolvedSubjectId,
          departments:
            validDepartmentIds.length > 0
              ? {
                create: validDepartmentIds.map((departmentId) => ({ departmentId })),
              }
              : undefined,
        },
        include: {
          school: true,
          departments: {
            include: { department: true },
          },
          class: true,
          session: true,
          teacher: true,
          subjectExamPapers: true,
        },
      }),
    "createExam_insert"
  );

  if (exam.schoolId) {
    const creatorLabel =
      actor.userType === UserRole.ADMIN
        ? "a school administrator"
        : exam.teacher?.name || "a teacher";
    createNotification({
      recipientType: "SCHOOL",
      recipientId: exam.schoolId,
      type: "GENERAL",
      title: "New Assessment Draft Created",
      message: `A new assessment "${exam.title}" has been created as a draft by ${creatorLabel}.`,
    }).catch((err) => console.error("Failed to notify school of exam creation:", err));
  }

  return exam;
}

