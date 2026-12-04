import prisma, { withRetry } from "../../../config/database";
import { LinkEntityType, LinkStatus, LinkType, Prisma } from "@prisma/client";
import { runThrottled } from "../../../utils/throttle";

const TEACHER_POINTER_HEAL_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Helper to retrieve canonical active linked & disconnected teacher IDs for a school.
 * Excludes teachers whose link request is still PENDING or whose link was DISCONNECTED/REJECTED.
 */
export const getActiveSchoolTeacherFilter = async (
  resolvedSchoolId: string,
): Promise<Prisma.TeacherWhereInput> => {
  const [links, pendingRequests] = await Promise.all([
    withRetry(
      () =>
        prisma.relationshipLink.findMany({
          where: {
            linkType: LinkType.SCHOOL_TEACHER,
            OR: [
              { schoolId: resolvedSchoolId },
              {
                leftEntityType: LinkEntityType.SCHOOL,
                leftEntityId: resolvedSchoolId,
                rightEntityType: LinkEntityType.TEACHER,
              },
              {
                rightEntityType: LinkEntityType.SCHOOL,
                rightEntityId: resolvedSchoolId,
                leftEntityType: LinkEntityType.TEACHER,
              },
            ],
          },
          select: {
            status: true,
            leftEntityType: true,
            leftEntityId: true,
            rightEntityType: true,
            rightEntityId: true,
          },
        }),
      "school.getActiveSchoolTeacherFilter.links",
    ),
    withRetry(
      () =>
        prisma.linkRequest.findMany({
          where: {
            linkType: LinkType.SCHOOL_TEACHER,
            status: { in: ["PENDING", "REJECTED", "CANCELLED", "EXPIRED"] },
            OR: [
              { schoolId: resolvedSchoolId },
              { requesterSchoolId: resolvedSchoolId },
              { targetSchoolId: resolvedSchoolId },
              { requesterType: LinkEntityType.SCHOOL, requesterId: resolvedSchoolId },
              { targetType: LinkEntityType.SCHOOL, targetId: resolvedSchoolId },
            ],
          },
          select: {
            requesterType: true,
            requesterId: true,
            targetType: true,
            targetId: true,
            requesterTeacherId: true,
            targetTeacherId: true,
          },
        }),
      "school.getActiveSchoolTeacherFilter.pendingRequests",
    ),
  ]);

  const activeTeacherIds = new Set<string>();
  const inactiveTeacherIds = new Set<string>();

  for (const link of links) {
    const teacherId =
      link.leftEntityType === LinkEntityType.TEACHER
        ? link.leftEntityId
        : link.rightEntityType === LinkEntityType.TEACHER
          ? link.rightEntityId
          : null;
    if (!teacherId) continue;
    if (link.status === LinkStatus.ACTIVE) {
      activeTeacherIds.add(teacherId);
    } else {
      inactiveTeacherIds.add(teacherId);
    }
  }

  for (const req of pendingRequests) {
    const tId =
      req.requesterTeacherId ||
      req.targetTeacherId ||
      (req.requesterType === LinkEntityType.TEACHER
        ? req.requesterId
        : req.targetType === LinkEntityType.TEACHER
          ? req.targetId
          : null);
    if (tId && !activeTeacherIds.has(tId)) {
      inactiveTeacherIds.add(tId);
    }
  }

  const activeIdList = Array.from(activeTeacherIds);
  const excludedIds = Array.from(inactiveTeacherIds).filter(
    (id) => !activeTeacherIds.has(id),
  );

  // Fire-and-forget cleanup of stale school pointers on claimed teachers who lack an ACTIVE SCHOOL_TEACHER link.
  // Throttled per school: this runs on every teacher listing, and the 4 bulk writes were
  // repeated on each call even when nothing was stale. The returned filter does not depend on it.
  const staleFilterBase: Prisma.TeacherWhereInput =
    activeIdList.length > 0 ? { id: { notIn: activeIdList } } : {};
  runThrottled(
    `teacher-pointer-heal:${resolvedSchoolId}`,
    TEACHER_POINTER_HEAL_INTERVAL_MS,
    () =>
      Promise.all([
        prisma.teacher.updateMany({
          where: { isClaimed: true, ...staleFilterBase, activeSchoolId: resolvedSchoolId },
          data: { activeSchoolId: null },
        }),
        prisma.teacher.updateMany({
          where: { isClaimed: true, ...staleFilterBase, primarySchoolId: resolvedSchoolId },
          data: { primarySchoolId: null },
        }),
        prisma.teacher.updateMany({
          where: { isClaimed: true, ...staleFilterBase, currentSchoolId: resolvedSchoolId },
          data: { currentSchoolId: null },
        }),
        prisma.teacher.updateMany({
          where: { isClaimed: true, ...staleFilterBase, schoolId: resolvedSchoolId },
          data: { schoolId: null },
        }),
      ]).then(() => undefined),
  ).catch((err) => {
    console.error("[school.getActiveSchoolTeacherFilter] Failed to heal stale teacher school pointers:", err);
  });

  return {
    AND: [
      {
        OR: [
          { id: { in: activeIdList } },
          {
            isClaimed: false,
            OR: [
              { primarySchoolId: resolvedSchoolId },
              { schoolId: resolvedSchoolId },
            ],
          },
        ],
      },
      ...(excludedIds.length > 0 ? [{ id: { notIn: excludedIds } }] : []),
    ],
  };
};

/**
 * Helper to retrieve canonical active linked & enrolled student filter for a school.
 * Excludes students whose link was DISCONNECTED or whose link request is still PENDING.
 *
 * Enrollment membership is expressed as a relation filter so Postgres evaluates it as a
 * semi-join, instead of loading every enrollment row in the school into Node and sending
 * the ids back as a giant IN list. Only the (small) set of exclusion candidates is checked
 * against enrollments in Node, which keeps the resulting filter identical to before:
 * a student enrolled in the school is never excluded.
 */
export const getActiveSchoolStudentFilter = async (
  resolvedSchoolId: string,
): Promise<Prisma.StudentWhereInput> => {
  const [links, pendingRequests] = await Promise.all([
    withRetry(
      () =>
        prisma.relationshipLink.findMany({
          where: {
            linkType: LinkType.SCHOOL_STUDENT,
            OR: [
              { leftEntityId: resolvedSchoolId },
              { rightEntityId: resolvedSchoolId },
            ],
          },
          select: {
            status: true,
            leftEntityType: true,
            leftEntityId: true,
            rightEntityId: true,
          },
        }),
      "school.getActiveSchoolStudentFilter.links",
    ),
    withRetry(
      () =>
        prisma.linkRequest.findMany({
          where: {
            linkType: LinkType.SCHOOL_STUDENT,
            status: { in: ["PENDING", "REJECTED", "CANCELLED", "EXPIRED"] },
            OR: [
              { requesterSchoolId: resolvedSchoolId },
              { targetSchoolId: resolvedSchoolId },
            ],
          },
          select: {
            requesterStudentId: true,
            targetStudentId: true,
          },
        }),
      "school.getActiveSchoolStudentFilter.pendingRequests",
    ),
  ]);

  const activeLinkStudentIds = new Set<string>();
  const inactiveStudentIds = new Set<string>();

  for (const link of links) {
    const studentId =
      link.leftEntityType === LinkEntityType.STUDENT
        ? link.leftEntityId
        : link.rightEntityId;
    if (link.status === LinkStatus.ACTIVE) {
      activeLinkStudentIds.add(studentId);
    } else {
      inactiveStudentIds.add(studentId);
    }
  }

  for (const req of pendingRequests) {
    const sId = req.requesterStudentId || req.targetStudentId;
    if (sId) inactiveStudentIds.add(sId);
  }

  // Exclusion candidates: inactive/pending students that do not have an ACTIVE link.
  const candidateIds = Array.from(inactiveStudentIds).filter(
    (id) => !activeLinkStudentIds.has(id),
  );

  // Enrolled students are always kept, so drop any candidate enrolled in this school.
  let excludedIds = candidateIds;
  if (candidateIds.length > 0) {
    const enrolledCandidates = await withRetry(
      () =>
        prisma.classEnrollment.findMany({
          where: {
            studentId: { in: candidateIds },
            class: { schoolId: resolvedSchoolId },
          },
          select: { studentId: true },
          distinct: ["studentId"],
        }),
      "school.getActiveSchoolStudentFilter.enrolledCandidates",
    );
    const enrolledSet = new Set(enrolledCandidates.map((e) => e.studentId));
    excludedIds = candidateIds.filter((id) => !enrolledSet.has(id));
  }

  return {
    AND: [
      {
        OR: [
          { id: { in: Array.from(activeLinkStudentIds) } },
          { classes: { some: { class: { schoolId: resolvedSchoolId } } } },
          { schoolId: resolvedSchoolId },
        ],
      },
      ...(excludedIds.length > 0 ? [{ id: { notIn: excludedIds } }] : []),
    ],
  };
};
