import { Request } from "express";
import prisma from "../../config/database";
import {
  validateMemberOrParentSchoolAccess,
  validateSchoolAccess,
} from "../school/services/school-access.service";
import { UserRole } from "@prisma/client";
import { canTeacherManageSubject } from "../academic/teacher-subject.permissions";
import { canManageClass, canManageDepartment } from "../academic/academic.permissions";

export const canManageExam = async ({
  userId,
  userType,
  examId,
}: {
  userId: string;
  userType: UserRole;
  examId: string;
}) => {
  if (!examId) return false;

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });

  if (!exam) return false;

  if (userType === UserRole.ADMIN) {
    if (!exam.schoolId) return false;
    const schoolAdmin = await prisma.schoolAdmin.findFirst({
      where: {
        adminId: userId,
        schoolId: exam.schoolId,
        active: true,
      },
    });
    return !!schoolAdmin;
  }

  if (userType === UserRole.TEACHER) {
    if (exam.teacherId === userId) {
      return true;
    }
    if (exam.classId) {
      if (await canManageClass({ userId, userType, classId: exam.classId })) {
        return true;
      }
    }

    // Check if user can manage any of the departments this exam belongs to
    const examDepartments = await prisma.examDepartment.findMany({
      where: { examId }
    });

    for (const ed of examDepartments) {
      if (await canManageDepartment({ userId, userType, departmentId: ed.departmentId })) {
        return true;
      }
    }

    return false;
  }

  return false;
};

export const canManageSubjectPaper = async ({
  userId,
  userType,
  subjectPaperId,
}: {
  userId: string;
  userType: UserRole;
  subjectPaperId: string;
}) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: { 
      exams: {
        include: { exam: true }
      } 
    },
  });

  if (!paper) return false;

  if (userType === UserRole.ADMIN) {
    // Check paper's own schoolId or if any linked exam belongs to admin's school
    const schoolId = paper.schoolId || paper.exams?.[0]?.exam?.schoolId;
    if (!schoolId) return false;
    
    const schoolAdmin = await prisma.schoolAdmin.findFirst({
      where: {
        adminId: userId,
        schoolId,
        active: true,
      },
    });
    return !!schoolAdmin;
  }

  if (userType === UserRole.TEACHER) {
    if (paper.teacherId === userId) return true;

    // Check if teacher can manage any of the exams this paper is linked to
    for (const link of paper.exams) {
      const allowed = await canManageExam({
        userId,
        userType,
        examId: link.examId,
      });
      if (allowed) return true;
    }

    if (!paper.teacherId) {
      // If no teacher is assigned, allow any teacher from the same school to manage it
      const paperSchoolId = paper.schoolId || paper.exams?.[0]?.exam?.schoolId;
      if (paperSchoolId) {
        const teacherProfile = await prisma.teacher.findUnique({ where: { id: userId } });
        if (teacherProfile && (('activeSchoolId' in teacherProfile ? (teacherProfile as any).activeSchoolId === paperSchoolId : false) || ('primarySchoolId' in teacherProfile ? (teacherProfile as any).primarySchoolId === paperSchoolId : false))) {
          return true;
        }
      }
    }

    return canTeacherManageSubject({
      teacherId: userId,
      subjectId: paper.subjectId as string,
      schoolId: paper.schoolId || paper.exams?.[0]?.exam?.schoolId || undefined,
    });
  }

  return false;
};

const ACTIVE_PARENT_LINK_STATUSES = ["active", "ACCEPTED", "Active"];

/**
 * Staff who may see every student's results for an exam: super admins, admins of the
 * exam's school, the exam's own teacher, and teachers connected to the exam's school.
 */
export const canViewExamResultsAsStaff = async (req: Request, examId: string): Promise<boolean> => {
  const user = req.user;
  if (!user?.id || !examId) return false;
  if (user.userType === "SUPER_ADMIN" || user.role === "SUPER_ADMIN") return true;
  if (user.userType !== UserRole.ADMIN && user.userType !== UserRole.TEACHER) return false;

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    select: { schoolId: true, teacherId: true },
  });
  if (!exam) return false;

  if (user.userType === UserRole.TEACHER && exam.teacherId === user.id) return true;
  if (!exam.schoolId) return false;

  if (user.userType === UserRole.ADMIN) {
    if (validateSchoolAccess(req, exam.schoolId)) return true;
    const schoolAdmin = await prisma.schoolAdmin.findFirst({
      where: { adminId: user.id, schoolId: exam.schoolId, active: true },
      select: { id: true },
    });
    return !!schoolAdmin;
  }

  return validateMemberOrParentSchoolAccess(req, exam.schoolId);
};

/**
 * Whether the caller may see one student's attempt, result or review for an exam:
 * the student themself, a parent with an active link to the student, or staff who
 * can view the exam's results.
 */
export const canViewStudentExamData = async (
  req: Request,
  examId: string,
  studentId: string,
): Promise<boolean> => {
  const user = req.user;
  if (!user?.id || !studentId) return false;

  if (user.userType === UserRole.STUDENT) return user.id === studentId;

  if (user.userType === UserRole.PARENT) {
    const link = await prisma.parentChildLink.findFirst({
      where: { parentId: user.id, studentId, status: { in: ACTIVE_PARENT_LINK_STATUSES } },
      select: { id: true },
    });
    return !!link;
  }

  return canViewExamResultsAsStaff(req, examId);
};
