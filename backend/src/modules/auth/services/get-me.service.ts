import { AdminRole, UserRole } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";

export async function getMeService(
  userId: string,
  userType?: string
): Promise<Record<string, unknown> | null> {
  if (userType === UserRole.ADMIN || userType === "SUPER_ADMIN") {
    const user = await withRetry(
      () =>
        prisma.admin.findUnique({
          where: { id: userId },
          include: {
            schoolAdmins: {
              include: { school: true },
              // Clients use the first school, so one the admin was removed from must not lead.
              orderBy: [{ active: "desc" }, { createdAt: "desc" }],
            },
          },
        }),
      "getMe_admin_findUnique"
    );

    if (!user) return null;

    const schools = user.schoolAdmins.map((sa) => ({
      schoolId: sa.school?.id,
      schoolName: sa.school?.name,
      schoolCode: sa.school?.schoolCode,
      logo: sa.school?.logo || null,
      adminRole: sa.role,
      active: sa.active,
      joinedAt: sa.createdAt,
      approved:
        sa.role === AdminRole.SCHOOL_OWNER || user.status === "APPROVED",
    }));
    const primarySchool =
      user.schoolAdmins.find((sa) => sa.active)?.school ||
      user.schoolAdmins[0]?.school ||
      null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      adminRole: user.schoolAdmins[0]?.role || null,
      require2FA: user.isTwoFactorEnabled || false,
      hasPassword: Boolean(user.password),
      authProvider: user.authProvider || "EMAIL",
      adminCode: user.adminCode,
      schoolCode: primarySchool?.schoolCode || null,
      profileImage: user.profileImage,
      bannerImage: user.bannerImage,
      gender: user.gender,
      schools,
      plan: primarySchool?.plan || user.plan,
      trialUsed: primarySchool?.trialUsed ?? user.trialUsed,
      tenantId: user.tenantId,
    };
  }

  if (userType === UserRole.TEACHER) {
    const teacher = await withRetry(
      () =>
        prisma.teacher.findUnique({
          where: { id: userId },
          include: {
            school: true,
            currentSchool: true,
            primarySchool: true,
          },
        }),
      "getMe_teacher_findUnique"
    );

    if (!teacher) return null;

    let normalizedSchool =
      teacher.currentSchool || teacher.primarySchool || teacher.school || null;
    let activeSchoolId =
      teacher.activeSchoolId ||
      teacher.primarySchoolId ||
      teacher.currentSchoolId ||
      teacher.schoolId;

    if (!normalizedSchool || !activeSchoolId) {
      const [relLink, tSub, cTeach] = await withRetry(
        () =>
          Promise.all([
            prisma.relationshipLink.findFirst({
              where: {
                status: "ACTIVE",
                OR: [
                  { leftEntityId: teacher.id, leftEntityType: "TEACHER" },
                  { rightEntityId: teacher.id, rightEntityType: "TEACHER" },
                ],
              },
              select: { schoolId: true },
            }),
            prisma.teacherSubject.findFirst({
              where: { teacherId: teacher.id, schoolId: { not: null } },
              select: { schoolId: true },
            }),
            prisma.classTeacher.findFirst({
              where: { teacherId: teacher.id },
              include: { class: { select: { schoolId: true } } },
            }),
          ]),
        "getMe_teacher_schoolHeal"
      );

      const foundSchoolId =
        relLink?.schoolId || tSub?.schoolId || cTeach?.class?.schoolId;
      if (foundSchoolId) {
        activeSchoolId = foundSchoolId;
        if (!normalizedSchool) {
          normalizedSchool = await withRetry(
            () => prisma.school.findUnique({ where: { id: foundSchoolId } }),
            "getMe_teacher_school_findUnique"
          );
        }
        prisma.teacher
          .update({
            where: { id: teacher.id },
            data: { activeSchoolId: foundSchoolId },
          })
          .catch((e) =>
            console.error(
              "[auth.getMe] Failed to self-heal teacher activeSchoolId:",
              e
            )
          );
      }
    }

    return {
      id: teacher.id,
      name: teacher.name,
      email: teacher.email,
      role: teacher.role,
      require2FA: teacher.isTwoFactorEnabled || false,
      hasPassword: Boolean(teacher.password),
      authProvider: teacher.authProvider || "EMAIL",
      teacherCode: teacher.teacherCode,
      profileImage: teacher.profileImage,
      bannerImage: teacher.bannerImage,
      gender: teacher.gender,
      primarySchoolId: teacher.primarySchoolId,
      activeSchoolId: activeSchoolId || teacher.activeSchoolId,
      schoolId: activeSchoolId || teacher.schoolId,
      isClaimed: teacher.isClaimed,
      tenantId: teacher.tenantId,
      school: normalizedSchool,
    };
  }

  if (userType === UserRole.STUDENT) {
    const student = await withRetry(
      () =>
        prisma.student.findUnique({
          where: { id: userId },
        }),
      "getMe_student_findUnique"
    );

    if (!student) return null;

    return {
      id: student.id,
      name: student.name,
      email: student.email,
      role: student.role,
      require2FA: student.isTwoFactorEnabled || false,
      hasPassword: Boolean(student.password),
      authProvider: student.authProvider || "EMAIL",
      allowSchoolDeviceVerification: Boolean(
        student.allowSchoolDeviceVerification
      ),
      studentCode: student.studentCode,
      profileImage: student.profileImage,
      bannerImage: student.bannerImage,
      gender: student.gender,
      grade: student.gradeLevel,
      departmentId: student.departmentId,
      plan: student.plan,
      tenantId: student.tenantId,
    };
  }

  if (userType === UserRole.PARENT) {
    const parent = await withRetry(
      () =>
        prisma.parent.findUnique({
          where: { id: userId },
          include: {
            children: {
              include: {
                student: true,
              },
            },
          },
        }),
      "getMe_parent_findUnique"
    );

    if (!parent) return null;

    const children =
      parent.children?.map((c) => ({
        studentId: c.student?.id,
        studentName: c.student?.name,
        studentCode: c.student?.studentCode,
        studentImage: c.student?.profileImage,
        linkStatus: c.status,
      })) || [];

    return {
      id: parent.id,
      name: parent.fullName,
      email: parent.email,
      phone: parent.phone,
      role: parent.role,
      require2FA: parent.isTwoFactorEnabled || false,
      hasPassword: Boolean(parent.password),
      authProvider: parent.authProvider || "EMAIL",
      parentCode: parent.parentCode,
      profileImage: parent.profileImage,
      bannerImage: parent.bannerImage,
      gender: parent.gender,
      tenantId: parent.tenantId,
      children,
    };
  }

  return null;
}
