import prisma, { withRetry } from "../../../config/database";
import { getIO } from "../../../socket";
import { createNotification } from "../../notification/notification.service";

export interface StudentPreferenceResult {
  status: number;
  success: boolean;
  message: string;
  data?: {
    allowSchoolDeviceVerification: boolean;
    schoolId: string | null;
    schoolName: string | null;
    cancelledPendingCount?: number;
  };
}

/**
 * Resolves a student's active linked school (either direct Student.schoolId or an ACTIVE SCHOOL_STUDENT link).
 */
export async function resolveStudentActiveSchool(studentId: string): Promise<{
  schoolId: string | null;
  schoolName: string | null;
}> {
  const student = await withRetry(
    () =>
      prisma.student.findUnique({
        where: { id: studentId },
        select: {
          schoolId: true,
          school: { select: { id: true, name: true } },
        },
      }),
    "resolveStudentActiveSchool_student"
  );

  if (student?.school?.id) {
    return { schoolId: student.school.id, schoolName: student.school.name };
  }

  const link = await withRetry(
    () =>
      prisma.relationshipLink.findFirst({
        where: {
          linkType: "SCHOOL_STUDENT",
          status: "ACTIVE",
          OR: [
            { leftEntityId: studentId, leftEntityType: "STUDENT" },
            { rightEntityId: studentId, rightEntityType: "STUDENT" },
          ],
        },
        include: {
          school: { select: { id: true, name: true } },
        },
      }),
    "resolveStudentActiveSchool_link"
  );

  if (link?.school?.id) {
    return { schoolId: link.school.id, schoolName: link.school.name };
  }

  return { schoolId: null, schoolName: null };
}

export async function updateStudentSchoolDevicePreferenceService(
  studentId: string,
  allowSchoolDeviceVerification: boolean
): Promise<StudentPreferenceResult> {
  const student = await withRetry(
    () =>
      prisma.student.findUnique({
        where: { id: studentId },
        select: { id: true, name: true, email: true },
      }),
    "updateStudentPreference_findStudent"
  );

  if (!student) {
    return { status: 404, success: false, message: "Student account not found" };
  }

  const { schoolId, schoolName } = await resolveStudentActiveSchool(studentId);

  if (allowSchoolDeviceVerification && !schoolId) {
    return {
      status: 400,
      success: false,
      message:
        "You must be linked to an active school before enabling school-assisted device verification.",
    };
  }

  await withRetry(
    () =>
      prisma.student.update({
        where: { id: studentId },
        data: {
          allowSchoolDeviceVerification,
          allowSchoolDeviceVerificationUpdatedAt: new Date(),
        },
      }),
    "updateStudentPreference_update"
  );

  let cancelledPendingCount = 0;

  if (!allowSchoolDeviceVerification) {
    const pendingRequests = await withRetry(
      () =>
        prisma.schoolDeviceVerificationRequest.findMany({
          where: {
            studentId,
            status: "PENDING",
          },
          select: { id: true, schoolId: true },
        }),
      "updateStudentPreference_findPending"
    );

    if (pendingRequests.length > 0) {
      const updated = await withRetry(
        () =>
          prisma.schoolDeviceVerificationRequest.updateMany({
            where: {
              studentId,
              status: "PENDING",
            },
            data: {
              status: "CANCELLED",
              denialReason: "Student disabled school-assisted device verification.",
            },
          }),
        "updateStudentPreference_cancelPending"
      );
      cancelledPendingCount = updated.count;

      try {
        const io = getIO();
        for (const reqRow of pendingRequests) {
          io.to(`device-verification:${reqRow.id}`).emit(
            "device-verification:resolved",
            {
              requestId: reqRow.id,
              status: "CANCELLED",
              reason: "School-assisted device verification was turned off.",
            }
          );
          io.to(`school:${reqRow.schoolId}:admins`).emit(
            "device-verification:updated",
            {
              requestId: reqRow.id,
              status: "CANCELLED",
            }
          );
        }
      } catch {
        // Socket server may not be initialized in isolated test runs
      }
    }
  }

  createNotification({
    recipientType: "STUDENT",
    recipientId: studentId,
    type: "GENERAL",
    title: allowSchoolDeviceVerification
      ? "School Device Verification Enabled"
      : "School Device Verification Disabled",
    message: allowSchoolDeviceVerification
      ? `School administrators at ${schoolName || "your school"} can now approve new device login verifications for your account during school sessions.`
      : "School administrators can no longer approve new device login verifications for your account.",
  }).catch(() => undefined);

  return {
    status: 200,
    success: true,
    message: allowSchoolDeviceVerification
      ? `School-assisted device verification enabled for ${schoolName || "your school"}.`
      : "School-assisted device verification disabled.",
    data: {
      allowSchoolDeviceVerification,
      schoolId,
      schoolName,
      cancelledPendingCount,
    },
  };
}

