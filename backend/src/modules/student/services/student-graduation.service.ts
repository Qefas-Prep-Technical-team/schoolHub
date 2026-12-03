import { EnrollmentStatus, HistoryEventType } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";
import { createNotification } from "../../notification/notification.service";

export interface UngraduateStudentParams {
  studentId: string;
  adminId: string;
  fallbackSchoolId?: string;
  classId?: string | null;
  reason?: string;
}

export async function ungraduateStudentService(params: UngraduateStudentParams) {
  const { studentId, adminId, fallbackSchoolId, reason } = params;
  const normalizedClassId =
    params.classId && params.classId.trim().length > 0
      ? params.classId.trim()
      : null;

  const schoolAdmin = await withRetry(
    () =>
      prisma.schoolAdmin.findFirst({
        where: { adminId, active: true },
        include: { school: { select: { id: true, name: true } } },
      }),
    "ungraduateStudent_findSchoolAdmin"
  );

  const schoolId = schoolAdmin?.schoolId || fallbackSchoolId;
  if (!schoolId) {
    return {
      status: 403,
      success: false,
      message: "You are not assigned to an active school.",
    };
  }

  const student = await withRetry(
    () =>
      prisma.student.findFirst({
        where: {
          id: studentId,
          OR: [
            { schoolId },
            { originalSchoolId: schoolId },
            { enrollments: { some: { schoolId } } },
          ],
        },
        include: {
          parentLinks: {
            where: { status: "active" },
            select: { parentId: true },
          },
        },
      }),
    "ungraduateStudent_findStudent"
  );

  if (!student) {
    return {
      status: 404,
      success: false,
      message: "Student not found or does not belong to your school.",
    };
  }

  const currentStatus = (student.status || "").toUpperCase();
  if (currentStatus !== "GRADUATED" && currentStatus !== "ALUMNI") {
    return {
      status: 400,
      success: false,
      message: "This student is not currently marked as graduated.",
    };
  }

  let targetClass: {
    id: string;
    name: string;
    section: string | null;
    level: string | null;
  } | null = null;

  if (normalizedClassId) {
    targetClass = await withRetry(
      () =>
        prisma.class.findFirst({
          where: { id: normalizedClassId, schoolId },
          select: { id: true, name: true, section: true, level: true },
        }),
      "ungraduateStudent_findClass"
    );

    if (!targetClass) {
      return {
        status: 400,
        success: false,
        message: "Selected class was not found in your school.",
      };
    }
  }

  const targetClassDisplayName = targetClass
    ? [targetClass.name, targetClass.section].filter(Boolean).join(" ")
    : null;

  const trimmedReason = reason?.trim() || undefined;

  const updated = await withRetry(
    () =>
      prisma.$transaction(async (tx) => {
        // 1. Restore student status to ACTIVE and ensure schoolId linkage
        const restoredStudent = await tx.student.update({
          where: { id: student.id },
          data: {
            status: "ACTIVE",
            schoolId: student.schoolId || student.originalSchoolId || schoolId,
            ...(targetClass?.level
              ? { gradeLevel: targetClass.level, level: targetClass.level }
              : {}),
          },
          select: {
            id: true,
            name: true,
            status: true,
            schoolId: true,
            gradeLevel: true,
            level: true,
          },
        });

        // 2. Reactivate the latest GRADUATED StudentEnrollment row, or create an ACTIVE one
        const latestGraduatedEnrollment = await tx.studentEnrollment.findFirst({
          where: {
            studentId: student.id,
            schoolId,
            status: EnrollmentStatus.GRADUATED,
          },
          orderBy: { createdAt: "desc" },
        });

        if (latestGraduatedEnrollment) {
          await tx.studentEnrollment.update({
            where: { id: latestGraduatedEnrollment.id },
            data: {
              status: EnrollmentStatus.ACTIVE,
              exitDate: null,
              exitReason: null,
              exitNotes: null,
            },
          });
        } else {
          const existingActive = await tx.studentEnrollment.findFirst({
            where: {
              studentId: student.id,
              schoolId,
              status: EnrollmentStatus.ACTIVE,
            },
          });
          if (!existingActive) {
            await tx.studentEnrollment.create({
              data: {
                studentId: student.id,
                schoolId,
                status: EnrollmentStatus.ACTIVE,
              },
            });
          }
        }

        // 3. Optionally re-enroll student into selected class (enforcing single active class)
        if (targetClass) {
          await tx.classEnrollment.deleteMany({
            where: {
              studentId: student.id,
              classId: { not: targetClass.id },
            },
          });
          await tx.classEnrollment.upsert({
            where: {
              classId_studentId: {
                classId: targetClass.id,
                studentId: student.id,
              },
            },
            create: {
              classId: targetClass.id,
              studentId: student.id,
            },
            update: {},
          });
        }

        // 4. Record audit history event
        await tx.studentHistory.create({
          data: {
            studentId: student.id,
            schoolId,
            eventType: HistoryEventType.RE_ENROLLED,
            title: "Graduation Reversed (Re-enrolled)",
            description:
              trimmedReason ||
              (targetClassDisplayName
                ? `Graduation status was reversed and the student was re-enrolled into ${targetClassDisplayName}.`
                : "Graduation status was reversed and active student enrollment was restored."),
            meta: {
              action: "UNGRADUATED",
              previousStatus: student.status,
              restoredClassId: targetClass?.id || undefined,
              restoredClassName: targetClassDisplayName || undefined,
              reason: trimmedReason || undefined,
            },
            performedBy: adminId,
            date: new Date(),
          },
        });

        return restoredStudent;
      }),
    "ungraduateStudent_transaction"
  );

  // Non-blocking notifications to student and linked parents
  createNotification({
    recipientType: "STUDENT",
    recipientId: student.id,
    senderType: "SCHOOL",
    senderId: schoolId,
    type: "GENERAL",
    title: "Enrollment Restored to Active",
    message: targetClassDisplayName
      ? `Your graduation status has been reversed and you have been re-enrolled into ${targetClassDisplayName}.`
      : "Your graduation status has been reversed and your active school enrollment has been restored.",
    meta: {
      studentId: student.id,
      action: "UNGRADUATED",
      restoredClassId: targetClass?.id,
    },
  }).catch(() => undefined);

  for (const link of student.parentLinks) {
    createNotification({
      recipientType: "PARENT",
      recipientId: link.parentId,
      senderType: "SCHOOL",
      senderId: schoolId,
      type: "GENERAL",
      title: "Student Enrollment Restored",
      message: `${student.name}'s graduation status has been reversed and active enrollment has been restored${targetClassDisplayName ? ` in ${targetClassDisplayName}` : ""}.`,
      meta: {
        studentId: student.id,
        action: "UNGRADUATED",
        restoredClassId: targetClass?.id,
      },
    }).catch(() => undefined);
  }

  return {
    status: 200,
    success: true,
    message: targetClassDisplayName
      ? `${student.name} has been ungraduated and re-enrolled into ${targetClassDisplayName}.`
      : `${student.name} has been ungraduated and restored to active status.`,
    data: {
      student: updated,
      restoredClass: targetClass
        ? { id: targetClass.id, name: targetClassDisplayName }
        : null,
    },
  };
}

