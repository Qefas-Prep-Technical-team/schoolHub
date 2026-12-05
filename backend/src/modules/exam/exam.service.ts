import prisma from "../../config/database";
import { runThrottled } from "../../utils/throttle";
import { enforceExamLimit } from "../subscription/quota.helpers";
import { createNotification } from "../notification/notification.service";
import {
  AssessmentStatus,
  ExamCategory,
  ExamMode,
  QuestionSource,
  QuestionType,
  SubjectPaperStatus,
  GradeStatus,
} from "@prisma/client";
import { validateExamQuestionInput } from "./exam.validation";
import { canManageSubjectPaper } from "./exam.permissions";

export const createExamService = async ({
  title,
  description,
  scope,
  category,
  creationMode,
  mode,
  schoolId,
  classId,
  sessionId,
  durationMinutes,
  aiPrompt,
  instructions,
  startDate,
  allowImmediateResult,
  resultReleaseAt,
  term,
  teacherId,
  subjectId,
  endDate,
  departmentIds = [],
}: {
  title: string;
  description?: string;
  scope: any;
  category?: any;
  creationMode: any;
  mode: ExamMode;
  schoolId?: string;
  departmentIds?: string[];
  classId?: string;
  sessionId?: string;
  term?: any;
  durationMinutes?: number;
  aiPrompt?: string;
  instructions?: string;
  startDate?: Date | string;
  allowImmediateResult?: boolean;
  resultReleaseAt?: Date | string;
  endDate?: Date | string;
  teacherId?: string;
  subjectId?: string;
}) => {
  if (schoolId) await enforceExamLimit(schoolId);
  console.log("LOG: [createExamService] Data received:", { title, scope, schoolId });

  const exam = await prisma.exam.create({
    data: {
      title,
      description: description || null,
      scope,
      category: category || "EXAM",
      creationMode,
      mode,
      schoolId: schoolId || null,
      classId: classId || null,
      sessionId: sessionId || null,
      durationMinutes: durationMinutes || null,
      aiPrompt: aiPrompt || null,
      instructions: instructions || null,
      startDate: startDate ? new Date(startDate) : null,
      allowImmediateResult: allowImmediateResult !== undefined ? allowImmediateResult : true,
      resultReleaseAt: resultReleaseAt ? new Date(resultReleaseAt) : null,
      endDate: endDate ? new Date(endDate) : null,
      term: term || null,
      teacherId: teacherId || null,
      subjectId: subjectId || null,
      departments: departmentIds.length > 0 ? {
        create: departmentIds.map(id => ({ departmentId: id }))
      } : undefined,
    },
    include: {
      school: true,
      departments: {
        include: { department: true }
      },
      class: true,
      session: true,
      teacher: true,
      subjectExamPapers: true,
    },
  });

  if (exam.schoolId) {
    createNotification({
      recipientType: "SCHOOL",
      recipientId: exam.schoolId,
      type: "GENERAL",
      title: "New Assessment Draft Created",
      message: `A new assessment "${exam.title}" has been created as a draft by ${exam.teacher?.name || 'a teacher'}.`,
    }).catch((err) => console.error("Failed to notify school of exam creation:", err));
  }

  return exam;
};

export const getExamsService = async (filters: {
  schoolId?: string;
  sessionId?: string;
  classId?: string;
  departmentIds?: string[];
  term?: any;
  status?: AssessmentStatus;
  category?: ExamCategory;
  availableForStudentId?: string;
  teacherId?: string;
  isPersonal?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  teacherClassesOnly?: string;
  currentTeacherId?: string;
}) => {
  const where: any = {};
  const studentId = filters.availableForStudentId;
  const teacherId = filters.teacherId;

  if (filters.isPersonal) {
    where.schoolId = null;
  } else if (filters.schoolId) {
    where.schoolId = filters.schoolId;
  }
  if (filters.sessionId) where.sessionId = filters.sessionId;
  if (filters.term) where.term = filters.term;
  if (filters.category) where.category = filters.category;
  if (filters.search) {
    where.title = { contains: filters.search, mode: "insensitive" };
  }

  // For students, we strictly enforce PUBLISHED status and multi-criteria targeting
  if (studentId) {
    console.log("LOG: [getExamsService] Fetching student info for filtering:", studentId);
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { classes: { include: { class: true } } },
    });

    if (!student) throw new Error("Student not found");

    // If student.schoolId is null, try to infer from their enrolled class
    const resolvedSchoolId = student.schoolId || student.classes[0]?.class?.schoolId || null;

    console.log("LOG: [getExamsService] Student data:", {
      schoolId: student.schoolId,
      resolvedSchoolId,
      departmentId: student.departmentId,
      classCount: student.classes.length,
      classIds: student.classes.map(c => c.classId),
    });

    where.status = AssessmentStatus.PUBLISHED;
    const studentClassIds = student.classes.map((c) => c.classId);

    // Consider class filter: if a specific classId filter was passed, verify the student is enrolled in it
    let targetClassIds: string[] = studentClassIds;
    if (filters.classId) {
      targetClassIds = studentClassIds.includes(filters.classId) ? [filters.classId] : [];
    }

    // If student has a department, collect the subject IDs belonging to their department
    let deptSubjectIds: string[] = [];
    if (student.departmentId) {
      const deptSubjects = await prisma.departmentSubject.findMany({
        where: { departmentId: student.departmentId },
        select: { subjectId: true },
      });
      deptSubjectIds = deptSubjects.map((ds) => ds.subjectId);
    }

    // Combine department targeting and department curriculum subject filters using AND
    // so both OR clauses are enforced instead of overwriting each other.
    const studentDeptAndFilters: any[] = [
      student.departmentId
        ? {
          OR: [
            { departments: { none: {} } },
            { departments: { some: { departmentId: student.departmentId } } },
          ],
        }
        : { departments: { none: {} } },
    ];

    // Subject filter for department:
    // If student has a department and subjects are assigned to that department,
    // only show exams for those subjects, or multi-paper exams containing at least one paper in those subjects,
    // or exams with no subject specified (general / multi-subject exams)
    const subjectDeptFilter =
      student.departmentId && deptSubjectIds.length > 0
        ? {
          OR: [
            { subjectId: { in: deptSubjectIds } },
            { subjectExamPapers: { some: { subjectPaper: { subjectId: { in: deptSubjectIds } } } } },
            {
              subjectId: null,
              subjectExamPapers: { none: {} },
            },
          ],
        }
        : null;

    if (subjectDeptFilter) {
      studentDeptAndFilters.push(subjectDeptFilter);
    }

    const orConditions: any[] = [];

    // 1. Exams with a connected class (exam.classId is not null):
    // Regardless of scope (CLASS, SCHOOL, DEPARTMENT), if there is a class connected to the exam,
    // verify the student's connected class matches (classId in targetClassIds).
    if (targetClassIds.length > 0) {
      orConditions.push({
        classId: { in: targetClassIds },
        AND: studentDeptAndFilters,
      });
    }

    // 2. School-wide or Department-wide exams WITHOUT a connected class (exam.classId is null):
    // Only include general non-class-specific exams if no specific class was requested by filter
    if (!filters.classId && resolvedSchoolId) {
      // SCHOOL-scope with NO class connected
      orConditions.push({
        schoolId: resolvedSchoolId,
        scope: "SCHOOL",
        classId: null,
        AND: studentDeptAndFilters,
      });

      // DEPARTMENT-scope with NO class connected
      if (student.departmentId) {
        orConditions.push({
          schoolId: resolvedSchoolId,
          scope: "DEPARTMENT",
          classId: null,
          departments: { some: { departmentId: student.departmentId } },
          ...(subjectDeptFilter ? { AND: [subjectDeptFilter] } : {}),
        });
      }
    }

    // Fallback: if student has NO school and NO classes (or requested a class they aren't enrolled in), return nothing
    if (orConditions.length === 0) {
      where.id = "none";
    } else {
      console.log("LOG: [getExamsService] Student OR conditions:", JSON.stringify(orConditions, null, 2));
      where.OR = orConditions;
    }
  } else {
    // Admin/Teacher filters
    if (filters.status) where.status = filters.status;
    if (filters.classId) where.classId = filters.classId;

    if (teacherId) {
      // Find subjects assigned to the teacher in the current context
      // Note: We use schoolId from filters to find the specific subjects the teacher manages in that school.
      const assignedSubjects = await prisma.teacherSubject.findMany({
        where: {
          teacherId,
          schoolId: filters.isPersonal ? null : (filters.schoolId || undefined)
        },
        select: { subjectId: true }
      });
      const subjectIds = assignedSubjects.map(s => s.subjectId);

      const primarySubjects = await prisma.subject.findMany({
        where: {
          teacherId,
          isArchived: false,
          schoolId: filters.isPersonal ? null : (filters.schoolId || undefined)
        },
        select: { id: true }
      });
      primarySubjects.forEach(s => {
        if (!subjectIds.includes(s.id)) subjectIds.push(s.id);
      });

      const teacherOrConditions: any[] = [];

      if (subjectIds.length > 0) {
        teacherOrConditions.push(
          { subjectId: { in: subjectIds } },
          { subjectExamPapers: { some: { subjectPaper: { subjectId: { in: subjectIds } } } } }
        );
      }

      const isSingleSubjectAssessment = filters.category === 'CA' || filters.category === 'QUIZ';

      // Check if they are assigned to any class directly (as form teacher or otherwise)
      const assignedClasses = await prisma.classTeacher.findMany({
        where: { teacherId },
        select: { classId: true }
      });
      const classIds = assignedClasses.map(c => c.classId);

      if (!isSingleSubjectAssessment && classIds.length > 0) {
        // Multi-subject terminal exams allow class teachers to monitor all papers in their class.
        // Strictly scope this to COMBINED terminal exams so class teachers with no subject
        // (or another subject) do not see other subjects' Quizzes, CAs, or Single-Subject Exams.
        teacherOrConditions.push({
          classId: { in: classIds },
          category: ExamCategory.EXAM,
          mode: ExamMode.COMBINED,
        });
      }

      // They can also always see assessments they created or where they are assigned on a paper
      teacherOrConditions.push(
        { teacherId },
        { subjectExamPapers: { some: { subjectPaper: { teacherId } } } }
      );

      if (teacherOrConditions.length > 0) {
        where.AND = [{ OR: teacherOrConditions }];
      } else {
        where.AND = [{ id: "none" }]; // no access to any exams
      }

      // If a specific class was requested, allow exams assigned to that class or unassigned to any class (classId is null)
      if (filters.classId) {
        where.AND.push({
          OR: [
            { classId: filters.classId },
            { classId: null }
          ]
        });
      }

      // Implement teacherClassesOnly scoping
      const isTeacherClassesOnly = filters.teacherClassesOnly === 'true';
      if (isTeacherClassesOnly) {
        if (filters.classId) {
          if (!classIds.includes(filters.classId)) {
            where.classId = "none";
          }
        } else {
          where.classId = { in: classIds };
        }
      }

      // If it's a teacher, we also usually only want to show their own creations if in personal context
      if (filters.isPersonal) {
        where.AND.push({ teacherId: filters.teacherId });
      }
    }

    if (filters.departmentIds && filters.departmentIds.length > 0) {
      where.departments = {
        some: { departmentId: { in: filters.departmentIds } }
      };
    }
  }

  const exams = await prisma.exam.findMany({
    where,
    include: {
      school: true,
      departments: {
        include: { department: true }
      },
      class: true,
      session: true,
      subject: {
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
              email: true,
              teacherCode: true,
              profileImage: true,
            },
          },
          teacherSubjects: {
            include: {
              teacher: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  teacherCode: true,
                  profileImage: true,
                },
              },
            },
          },
        },
      },
      subjectExamPapers: {
        include: {
          subjectPaper: {
            include: {
              subject: {
                include: {
                  teacher: {
                    select: {
                      id: true,
                      name: true,
                      email: true,
                      teacherCode: true,
                      profileImage: true,
                    },
                  },
                  teacherSubjects: {
                    include: {
                      teacher: {
                        select: {
                          id: true,
                          name: true,
                          email: true,
                          teacherCode: true,
                          profileImage: true,
                        },
                      },
                    },
                  },
                },
              },
              teacher: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  teacherCode: true,
                  profileImage: true,
                },
              },
              questions: {
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
      // Include student's attempt if studentId is filtered
      examAttempts: studentId ? {
        where: { studentId },
        take: 1, // Only need the most recent/unique attempt
        orderBy: { updatedAt: 'desc' }
      } : false,
      _count: {
        select: { examAttempts: true }
      }
    },
    orderBy: {
      createdAt: "desc",
    },
    ...(filters.page && filters.limit ? {
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    } : {}),
  });

  const total = filters.page && filters.limit ? await prisma.exam.count({ where }) : exams.length;

  // Collect all unique subjectIds across all papers for a direct teacher lookup
  const allSubjectIds = new Set<string>();
  (exams as any[]).forEach(exam => {
    if (exam.subjectId) {
      allSubjectIds.add(exam.subjectId);
    }
    exam.subjectExamPapers.forEach((link: any) => {
      if (link.subjectPaper?.subjectId) {
        allSubjectIds.add(link.subjectPaper.subjectId);
      }
    });
  });

  // Directly query ALL teacher assignments for those subjects — covers both TeacherSubject and Subject.teacherId
  const [teacherSubjectRecords, subjectPrimaryTeachers] = await Promise.all([
    allSubjectIds.size > 0
      ? prisma.teacherSubject.findMany({
        where: { subjectId: { in: Array.from(allSubjectIds) } },
        include: {
          teacher: {
            select: {
              id: true,
              name: true,
              email: true,
              teacherCode: true,
              profileImage: true,
            },
          },
        },
      })
      : Promise.resolve([]),
    allSubjectIds.size > 0
      ? prisma.subject.findMany({
        where: { id: { in: Array.from(allSubjectIds) } },
        select: {
          id: true,
          teacher: {
            select: {
              id: true,
              name: true,
              email: true,
              teacherCode: true,
              profileImage: true,
            },
          },
        },
      })
      : Promise.resolve([]),
  ]);

  // Build a map of subjectId -> Set of unique teachers
  const subjectTeachersMap = new Map<string, Map<string, any>>();
  for (const ts of teacherSubjectRecords as any[]) {
    if (!subjectTeachersMap.has(ts.subjectId)) subjectTeachersMap.set(ts.subjectId, new Map());
    if (ts.teacher) subjectTeachersMap.get(ts.subjectId)!.set(ts.teacher.id, ts.teacher);
  }
  for (const subj of subjectPrimaryTeachers as any[]) {
    if (subj.teacher) {
      if (!subjectTeachersMap.has(subj.id)) subjectTeachersMap.set(subj.id, new Map());
      subjectTeachersMap.get(subj.id)!.set(subj.teacher.id, subj.teacher);
    }
  }

  const formattedExams = (exams as any[]).map(exam => {
    const papers = exam.subjectExamPapers.map((link: any) => {
      const subjectPaper = link.subjectPaper;
      const teachersMap = new Map<string, any>();
      // Add paper's direct teacher
      if (subjectPaper?.teacher) teachersMap.set(subjectPaper.teacher.id, subjectPaper.teacher);
      // Add all teachers from the direct subject lookup (paper level)
      if (subjectPaper?.subjectId) {
        const subjectTeachers = subjectTeachersMap.get(subjectPaper.subjectId);
        if (subjectTeachers) {
          subjectTeachers.forEach((teacher: any, id: string) => teachersMap.set(id, teacher));
        }
      }
      // Add all teachers from the direct subject lookup (exam level)
      if (exam.subjectId) {
        const examSubjectTeachers = subjectTeachersMap.get(exam.subjectId);
        if (examSubjectTeachers) {
          examSubjectTeachers.forEach((teacher: any, id: string) => teachersMap.set(id, teacher));
        }
      }
      const assignedTeachers = Array.from(teachersMap.values());
      return {
        ...subjectPaper,
        examId: link.examId,
        assignedTeachers,
      };
    });

    const calculatedTotalMarks = (exam.totalMarks && Number(exam.totalMarks) > 0)
      ? Number(exam.totalMarks)
      : papers.reduce((sum: number, p: any) => {
        const pMarks = (p.totalMarks && Number(p.totalMarks) > 0)
          ? Number(p.totalMarks)
          : (p.questions || []).reduce((qSum: number, q: any) => qSum + (Number(q.marks) || 1), 0);
        return sum + pMarks;
      }, 0);

    return {
      ...exam,
      totalMarks: calculatedTotalMarks,
      subjectExamPapers: papers,
      subjectPapers: papers,
      totalPapers: papers.length,
      totalQuestions: papers.reduce((sum: number, p: any) => sum + (p.questions?.length || 0), 0)
    };
  });

  // If filtered for a student, enforce result visibility logic
  if (studentId) {
    const studentExams = formattedExams.map(exam => {
      const attempt = exam.examAttempts?.[0];
      if (attempt && !exam.allowImmediateResult) {
        const released = exam.resultReleaseAt && new Date() >= new Date(exam.resultReleaseAt);
        if (!released) {
          // Hide score-related data
          return {
            ...exam,
            examAttempts: [{
              ...attempt,
              totalScore: null,
              score: null // If any subject score exists
            }]
          };
        }
      }
      return exam;
    });

    return filters.page && filters.limit ? {
      data: studentExams,
      pagination: {
        total,
        pages: Math.ceil(total / filters.limit),
        page: filters.page,
        limit: filters.limit
      }
    } : studentExams;
  }

  return filters.page && filters.limit ? {
    data: formattedExams,
    pagination: {
      total,
      pages: Math.ceil(total / filters.limit),
      page: filters.page,
      limit: filters.limit
    }
  } : formattedExams;
};

export const getExamByIdService = async (id: string, excludeCorrectAnswers: boolean = false) => {
  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      school: true,
      departments: {
        include: { department: true }
      },
      class: true,
      session: true,
      subjectExamPapers: {
        include: {
          subjectPaper: {
            include: {
              subject: true,
              teacher: true,
              questions: {
                orderBy: { order: "asc" },
              },
            }
          }
        },
      },
    },
  });

  if (!exam) return null;

  const mappedPapers = (exam as any).subjectExamPapers.map((link: any) => ({
    ...link.subjectPaper,
    examId: link.examId
  }));

  const formattedExam = {
    ...exam,
    subjectExamPapers: mappedPapers,
    subjectPapers: mappedPapers,
    totalQuestions: mappedPapers.reduce((sum: number, p: any) => sum + (p.questions?.length || 0), 0)
  };

  if (excludeCorrectAnswers) {
    formattedExam.subjectExamPapers.forEach((paper: any) => {
      paper.questions = paper.questions.map((q: any) => ({
        ...q,
        correctAnswer: "", // Scrub sensitive data
        explanation: ""
      })) as any;
    });
  }

  return formattedExam;
};

export const getExamPapersService = async (examId: string, schoolId?: string, user?: { id: string; userType: string; schoolId?: string }) => {
  const whereClause: any = {
    examId,
    exam: schoolId ? { schoolId } : undefined,
  };

  // Only hide non-published papers for students
  if (user?.userType === "STUDENT") {
    whereClause.subjectPaper = { status: 'PUBLISHED' };
  }

  const links = await prisma.examSubjectPaper.findMany({
    where: whereClause,
    include: {
      subjectPaper: {
        include: {
          subject: {
            include: {
              teacher: true,
              teacherSubjects: {
                include: {
                  teacher: true,
                },
              },
            },
          },
          teacher: true,
          questions: {
            select: { id: true },
          },
        },
      },
    },
  });

  const allPapers = links.map(link => {
    const paper = link.subjectPaper;
    const directTeacher = paper.teacher ? [{ ...paper.teacher, isCreator: true }] : [];
    const subjectLeadTeacher = paper.subject?.teacher ? [{ ...paper.subject.teacher, isCreator: false }] : [];
    const subjectAssignedTeachers = (paper.subject as any)?.teacherSubjects?.map((ts: any) => ({
      ...ts.teacher,
      isCreator: false,
    })).filter(Boolean) || [];

    const teacherMap = new Map();
    [...directTeacher, ...subjectLeadTeacher, ...subjectAssignedTeachers].forEach(t => {
      if (t && t.id && !teacherMap.has(t.id)) teacherMap.set(t.id, t);
    });

    return {
      ...paper,
      examId: link.examId,
      assignedTeachers: Array.from(teacherMap.values()),
    };
  });

  // Authorization filter for teachers: hide papers they're not connected to before exam ends
  if (user && user.userType?.toUpperCase() === "TEACHER") {
    const now = new Date();

    // Get the exam details to check ownership and class connection
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      select: { endDate: true, teacherId: true, classId: true, schoolId: true },
    });
    const isAfterEndDate = exam?.endDate ? now > new Date(exam.endDate) : false;

    // If teacher is the creator of the exam, allow full access
    const isExamCreator = exam?.teacherId === user.id;

    // Check if teacher is assigned to the class of the exam
    let isClassTeacher = false;
    if (exam?.classId) {
      const ct = await prisma.classTeacher.findFirst({
        where: { teacherId: user.id, classId: exam.classId },
      });
      if (ct) isClassTeacher = true;
    }

    if (!isAfterEndDate && !isExamCreator && !isClassTeacher) {
      // Get teacher's connected subject IDs (via TeacherSubject and primary Subject)
      const [teacherSubjects, primarySubjects] = await Promise.all([
        prisma.teacherSubject.findMany({
          where: { teacherId: user.id },
          select: { subjectId: true },
        }),
        prisma.subject.findMany({
          where: { teacherId: user.id, isArchived: false },
          select: { id: true },
        }),
      ]);

      const connectedSubjectIds = new Set([
        ...teacherSubjects.map(ts => ts.subjectId),
        ...primarySubjects.map(s => s.id),
      ]);

      // Show papers connected to this teacher via subject, created by this teacher, or unassigned papers in same school
      return allPapers.filter(paper =>
        paper.teacherId === user.id ||
        (paper.subjectId && connectedSubjectIds.has(paper.subjectId)) ||
        (!paper.teacherId && paper.schoolId === exam?.schoolId)
      );
    }
  }

  return allPapers;
};

export const getSubjectPapersService = async (filters: {
  teacherId?: string,
  unlinkedOnly?: boolean,
  schoolId?: string,
  isPersonal?: boolean,
  sessionId?: string,
  term?: any,
  classId?: string,
  departmentIds?: string[],
  status?: string,
  page?: number,
  limit?: number,
  teacherClassesOnly?: string,
  currentTeacherId?: string,
  subjectId?: string,
  search?: string,
}) => {
  const where: any = {};

  if (filters.subjectId) {
    where.subjectId = filters.subjectId;
  }

  if (filters.search) {
    where.title = { contains: filters.search, mode: "insensitive" };
  }

  // 1. Filter by teacher (papers related to their assigned subjects)
  if (filters.teacherId) {
    // Get all subjects assigned to this teacher (via TeacherSubject or Subject.teacherId)
    const teacherSubjects = await prisma.teacherSubject.findMany({
      where: {
        teacherId: filters.teacherId,
        schoolId: filters.isPersonal ? null : (filters.schoolId || undefined)
      },
      select: { subjectId: true }
    });
    const teacherSubjectIds = teacherSubjects.map(ts => ts.subjectId);

    // Also include subjects where this teacher is the primary teacher in this school context
    const primarySubjects = await prisma.subject.findMany({
      where: {
        teacherId: filters.teacherId,
        isArchived: false,
        schoolId: filters.isPersonal ? null : (filters.schoolId || undefined)
      },
      select: { id: true }
    });
    primarySubjects.forEach(s => {
      if (!teacherSubjectIds.includes(s.id)) teacherSubjectIds.push(s.id);
    });

    if (!where.AND) where.AND = [];
    if (teacherSubjectIds.length > 0) {
      // Teacher can only see papers belonging to their assigned subjects
      // (either created by them or created for that subject in their school cohort)
      where.AND.push({
        subjectId: { in: teacherSubjectIds }
      });
    } else {
      // If the teacher has no assigned subjects, they cannot see any subject papers
      where.AND.push({ id: "none" });
    }

    // Exclude papers linked to CA, QUIZ, or SINGLE_SUBJECT exams (ASSIGNMENT is a separate model).
    // Single-paper assessments are already surfaced via their parent Exam/Quiz/CA record.
    where.AND.push({
      NOT: {
        exams: {
          some: {
            exam: {
              OR: [
                { category: { in: [ExamCategory.CA, ExamCategory.QUIZ] } },
                { mode: ExamMode.SINGLE_SUBJECT }
              ]
            }
          }
        }
      }
    });
  }

  // 3. Filter by school or personal context
  if (filters.isPersonal) {
    where.schoolId = null;
  } else if (filters.schoolId) {
    where.schoolId = filters.schoolId;
  }

  if (filters.unlinkedOnly) {
    where.exams = { none: {} };
  } else if (filters.sessionId || filters.term || filters.classId || (filters.departmentIds && filters.departmentIds.length > 0)) {
    const examConditions: any[] = [];
    if (filters.sessionId) {
      examConditions.push({ OR: [{ sessionId: filters.sessionId }, { sessionId: null }] });
    }
    if (filters.term) {
      examConditions.push({ OR: [{ term: filters.term }, { term: null }] });
    }
    if (filters.classId) {
      examConditions.push({ OR: [{ classId: filters.classId }, { classId: null }] });
    }
    if (filters.departmentIds && filters.departmentIds.length > 0) {
      examConditions.push({ departments: { some: { departmentId: { in: filters.departmentIds } } } });
    }
    const examFilters = examConditions.length > 0 ? { AND: examConditions } : {};

    if (filters.classId) {
      const classSubjects = await prisma.classSubject.findMany({
        where: { classId: filters.classId },
        select: { subjectId: true }
      });
      const classSubjectIds = classSubjects.map((cs: any) => cs.subjectId);

      where.AND = where.AND || [];
      where.AND.push({
        OR: [
          {
            subjectId: { in: classSubjectIds },
            exams: { none: {} }
          },
          { exams: { some: { exam: examFilters } } }
        ]
      });
    } else {
      // Advanced filtering via linked exams
      where.exams = {
        some: {
          exam: examFilters
        }
      };
    }
  }

  if (filters.status) {
    where.status = filters.status;
  }

  const papers = await prisma.subjectExamPaper.findMany({
    where,
    include: {
      subject: {
        include: {
          teacher: { select: { id: true, name: true, profileImage: true } },
          teacherSubjects: {
            include: {
              teacher: { select: { id: true, name: true, profileImage: true } }
            }
          }
        }
      },
      teacher: { select: { id: true, name: true, profileImage: true } },
      exams: {
        include: { exam: true }
      },
      questions: {
        select: { id: true, marks: true }
      },
      _count: {
        select: { examAttempts: true }
      }
    },
    orderBy: { createdAt: 'desc' },
    ...(filters.page && filters.limit ? {
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    } : {}),
  });

  // Build assignedTeachers for each paper: creator + subject's primary teacher + subject's TeacherSubject entries
  const enrichedPapers = papers.map((paper: any) => {
    const teachersMap = new Map<string, { id: string; name: string; profileImage?: string | null; isCreator: boolean }>();

    // Paper creator
    if (paper.teacher) {
      teachersMap.set(paper.teacher.id, { ...paper.teacher, isCreator: paper.teacher.id === paper.teacherId });
    }

    // Subject's primary teacher
    if (paper.subject?.teacher) {
      const t = paper.subject.teacher;
      if (!teachersMap.has(t.id)) {
        teachersMap.set(t.id, { ...t, isCreator: t.id === paper.teacherId });
      }
    }

    // Subject's assigned teachers via TeacherSubject
    if (paper.subject?.teacherSubjects) {
      for (const ts of paper.subject.teacherSubjects) {
        if (ts.teacher && !teachersMap.has(ts.teacher.id)) {
          teachersMap.set(ts.teacher.id, { ...ts.teacher, isCreator: ts.teacher.id === paper.teacherId });
        }
      }
    }

    const calculatedTotalMarks = (paper.totalMarks && paper.totalMarks > 0)
      ? paper.totalMarks
      : (paper.questions || []).reduce((sum: number, q: any) => sum + (Number(q.marks) || 1), 0);

    return {
      ...paper,
      totalMarks: calculatedTotalMarks,
      questionsCount: paper.questions?.length ?? 0,
      assignedTeachers: Array.from(teachersMap.values()),
    };
  });

  const total = filters.page && filters.limit ? await prisma.subjectExamPaper.count({ where }) : enrichedPapers.length;

  return filters.page && filters.limit ? {
    data: enrichedPapers,
    pagination: {
      total,
      pages: Math.ceil(total / filters.limit),
      page: filters.page,
      limit: filters.limit
    }
  } : enrichedPapers;
};

export const linkSubjectPaperToExamService = async (subjectPaperId: string, examId: string) => {
  return prisma.examSubjectPaper.upsert({
    where: {
      examId_subjectPaperId: {
        examId,
        subjectPaperId,
      },
    },
    update: {},
    create: {
      examId,
      subjectPaperId,
    },
  });
};

export const unlinkSubjectPaperService = async (subjectPaperId: string, examId?: string) => {
  if (examId) {
    return prisma.examSubjectPaper.delete({
      where: {
        examId_subjectPaperId: {
          examId,
          subjectPaperId,
        },
      },
    });
  } else {
    // If no examId provided, unlink from ALL exams (optional behavior, let's keep it safe)
    return prisma.examSubjectPaper.deleteMany({
      where: { subjectPaperId }
    });
  }
};

import { UserRole } from "@prisma/client";

export const getSubjectPaperByIdService = async (id: string, user?: any) => {
  // Proactively auto-submit any expired attempts for this paper that are lingering IN_PROGRESS.
  // Throttled to once per minute per paper (the cron sweeper also covers every exam).
  try {
    await runThrottled(`paper-attempt-sweep:${id}`, 60_000, async () => {
      const expiredSubAttempts = await prisma.subjectExamAttempt.findMany({
        where: {
          subjectPaperId: id,
          examAttempt: {
            status: "IN_PROGRESS",
            expiresAt: {
              lte: new Date(),
            },
          },
        },
        include: {
          examAttempt: {
            select: {
              examId: true,
              studentId: true,
            },
          },
        },
      });

      for (const item of expiredSubAttempts) {
        if (item.examAttempt?.examId && item.examAttempt?.studentId) {
          try {
            const { autoSubmitExpiredAttemptService } = await import("./exam-attempt.service.js");
            await autoSubmitExpiredAttemptService({
              examId: item.examAttempt.examId,
              studentId: item.examAttempt.studentId,
            });
          } catch (err) {
            console.warn(`[getSubjectPaperByIdService] Auto-submit sweep error for student ${item.examAttempt.studentId}:`, err);
          }
        }
      }
    });
  } catch (sweepErr) {
    console.error("[getSubjectPaperByIdService] Error sweeping expired subject attempts:", sweepErr);
  }

  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id },
    include: {
      exams: {
        include: {
          exam: {
            include: {
              departments: {
                include: { department: true }
              },
              class: true,
              session: true
            }
          }
        }
      },
      subject: true,
      teacher: true,
      school: {
        include: {
          settings: true
        }
      },
      questions: {
        orderBy: { order: "asc" },
      },
      examAttempts: {
        include: {
          answers: true,
          examAttempt: {
            include: {
              student: true
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      },
      grades: {
        include: {
          student: true,
          teacher: {
            select: { id: true, name: true }
          },
          auditLogs: {
            orderBy: { createdAt: "desc" },
            take: 1
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      }
    },
  });

  if (!paper) return null;

  // Resolve overrider names for grades from audit logs
  if (paper.grades && paper.grades.length > 0) {
    const teacherIds = new Set<string>();
    const adminIds = new Set<string>();

    paper.grades.forEach((g: any) => {
      const log = g.auditLogs?.[0];
      if (log) {
        if (log.changedByType === 'TEACHER') teacherIds.add(log.changedById);
        if (log.changedByType === 'ADMIN') adminIds.add(log.changedById);
      }
    });

    const nameMap = new Map<string, string>();
    if (teacherIds.size > 0) {
      const teachers = await prisma.teacher.findMany({ where: { id: { in: Array.from(teacherIds) } }, select: { id: true, name: true } });
      teachers.forEach(t => nameMap.set(t.id, t.name));
    }
    if (adminIds.size > 0) {
      const admins = await prisma.admin.findMany({ where: { id: { in: Array.from(adminIds) } }, select: { id: true, name: true } });
      admins.forEach(a => nameMap.set(a.id, a.name));
    }

    paper.grades = paper.grades.map((g: any) => {
      const log = g.auditLogs?.[0];
      return {
        ...g,
        overriderName: log ? nameMap.get(log.changedById) : null
      };
    }) as any;
  }

  // Tenant / School Isolation Check
  // Ensure that users can only access papers belonging to their own school, unless it's a global paper (no schoolId)
  if (user && user.schoolId && paper.schoolId && user.schoolId !== paper.schoolId) {
    throw new Error("FORBIDDEN_TENANT");
  }

  // Authorization Check for Teacher Previews
  if (user && user.userType?.toUpperCase() === "TEACHER") {
    const now = new Date();
    // Assuming a paper is linked to one or more exams. If multiple, we take the most permissive or earliest start date.
    // Usually a paper is linked to one exam.
    let isAfterEndDate = false;
    let hasExams = paper.exams.length > 0;

    if (hasExams) {
      // If ANY exam is past its end date, they can preview it (safest approach)
      isAfterEndDate = paper.exams.some(link => {
        const endDate = link.exam.endDate;
        return endDate && now > new Date(endDate);
      });
    }

    if (!isAfterEndDate) {
      // Check if the teacher is authorized to manage this paper
      const allowed = await canManageSubjectPaper({
        userId: user.id,
        userType: user.userType,
        subjectPaperId: paper.id,
      });

      if (!allowed) {
        throw new Error("FORBIDDEN_PREVIEW");
      }
    }
  }

  return paper;
};

export const createSubjectPaperService = async ({
  examId,
  subjectId,
  teacherId,
  schoolId,
  title,
  instructions,
  durationMinutes,
  readingContent,
  images,
  imageLabels,
  creationMode,
  category,
}: {
  examId?: string;
  subjectId?: string;
  schoolId?: string;
  teacherId?: string;
  title?: string;
  instructions?: string;
  durationMinutes?: number;
  readingContent?: string;
  images?: string[];
  imageLabels?: string[];
  creationMode?: "MANUAL" | "AI" | "HYBRID" | "OMR";
  category?: string;
}) => {
  // Verify teacherId actually exists in Teacher table so an Admin ID never causes a P2003 FK 500
  let safeTeacherId: string | null = null;
  if (teacherId) {
    const teacherRecord = await prisma.teacher.findUnique({
      where: { id: teacherId },
      select: { id: true },
    });
    safeTeacherId = teacherRecord?.id || null;
  }

  const safeSchoolId =
    schoolId && schoolId !== "default-tenant-id" ? schoolId : null;
  const safeDuration =
    durationMinutes !== undefined && durationMinutes !== null && Number.isFinite(Number(durationMinutes))
      ? Math.round(Number(durationMinutes))
      : null;
  const safeCreationMode =
    creationMode === "AI" || creationMode === "HYBRID" || creationMode === "MANUAL"
      ? creationMode
      : "MANUAL";

  const createdPaper = await prisma.subjectExamPaper.create({
    data: {
      subjectId: subjectId || null,
      schoolId: safeSchoolId,
      teacherId: safeTeacherId,
      title: title || null,
      instructions: instructions || null,
      durationMinutes: safeDuration,
      readingContent: readingContent || null,
      images: images || [],
      imageLabels: imageLabels || [],
      creationMode: safeCreationMode as any,
      category: (category as any) || "EXAM",
      exams: examId && examId !== 'none' ? {
        create: {
          examId
        }
      } : undefined,
    },
    include: {
      exams: {
        include: { exam: true }
      },
      subject: true,
      school: true,
      teacher: true,
    },
  });

  // Synchronize subjectId and teacherId onto the parent Exam if it is a single-paper assessment
  if (examId && examId !== "none" && (subjectId || teacherId)) {
    const parentExam = createdPaper.exams?.[0]?.exam;
    const isSingleAssessment =
      parentExam &&
      (parentExam.mode === ExamMode.SINGLE_SUBJECT ||
        parentExam.category === ExamCategory.CA ||
        parentExam.category === ExamCategory.QUIZ);

    if (isSingleAssessment) {
      const examSyncData: Record<string, string> = {};
      if (subjectId && !parentExam.subjectId) examSyncData.subjectId = subjectId;
      if (teacherId && !parentExam.teacherId) examSyncData.teacherId = teacherId;
      if (Object.keys(examSyncData).length > 0) {
        await prisma.exam.update({
          where: { id: examId },
          data: examSyncData,
        }).catch((err) => console.warn("[createSubjectPaperService] Parent exam sync failed:", err));
      }
    }
  }

  return createdPaper;
};

export const updateSubjectPaperService = async (paperId: string, data: {
  title?: string;
  instructions?: string;
  durationMinutes?: number;
  readingContent?: string;
  images?: string[];
  imageLabels?: string[];
  subjectId?: string;
  teacherId?: string;
  category?: string;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  allowImmediateResult?: boolean;
  allowQuestionReview?: boolean;
  resultReleaseAt?: Date | string | null;
  scope?: "SCHOOL" | "CLASS" | "DEPARTMENT";
  classId?: string | null;
  departmentIds?: string[];
  sessionId?: string | null;
  term?: any | null;
  examDescription?: string;
}) => {
  const updatedPaper = await prisma.subjectExamPaper.update({
    where: { id: paperId },
    data: {
      title: data.title || undefined,
      instructions: data.instructions || undefined,
      durationMinutes: data.durationMinutes !== undefined ? data.durationMinutes : undefined,
      readingContent: data.readingContent === "" ? null : (data.readingContent || undefined),
      images: data.images !== undefined ? data.images : undefined,
      imageLabels: data.imageLabels !== undefined ? data.imageLabels : undefined,
      subjectId: data.subjectId === "" ? null : (data.subjectId || undefined),
      teacherId: data.teacherId === "" ? null : (data.teacherId || undefined),
      category: data.category as any || undefined,
      updatedAt: new Date(),
    },
    include: {
      exams: {
        include: { exam: true }
      }
    }
  });

  // ONLY synchronize paper edits back to parent exam when the parent is a single-paper assessment.
  // Multi-paper (COMBINED) exams own their own title/settings independently of individual subject papers.
  const SINGLE_PAPER_CATEGORIES: string[] = ["QUIZ", "CA", "ASSIGNMENT"];
  const linkedExams = updatedPaper.exams || [];
  for (const link of linkedExams) {
    const ex = link.exam;
    const isParentSinglePaper = Boolean(
      ex &&
      ex.mode !== ExamMode.COMBINED &&
      (SINGLE_PAPER_CATEGORIES.includes(ex.category || "") ||
        ex.mode === ExamMode.SINGLE_SUBJECT)
    );
    if (ex && isParentSinglePaper) {
      const examSyncData: any = {};
      if (data.title && data.title !== ex.title) examSyncData.title = data.title;
      if (data.examDescription !== undefined && data.examDescription !== ex.description) {
        examSyncData.description = data.examDescription || null;
      }
      if (data.durationMinutes !== undefined && data.durationMinutes !== ex.durationMinutes) {
        examSyncData.durationMinutes = data.durationMinutes;
      }
      if (data.teacherId !== undefined && data.teacherId !== ex.teacherId) {
        examSyncData.teacherId = data.teacherId === "" ? null : data.teacherId;
      }
      if (data.subjectId !== undefined && data.subjectId !== ex.subjectId) {
        examSyncData.subjectId = data.subjectId === "" ? null : data.subjectId;
      }
      if (data.startDate !== undefined) {
        examSyncData.startDate = data.startDate ? new Date(data.startDate) : null;
      }
      if (data.endDate !== undefined) {
        examSyncData.endDate = data.endDate ? new Date(data.endDate) : null;
      }
      if (data.allowImmediateResult !== undefined) {
        examSyncData.allowImmediateResult = data.allowImmediateResult;
      }
      if (data.allowQuestionReview !== undefined) {
        examSyncData.allowQuestionReview = data.allowQuestionReview;
      }
      if (data.resultReleaseAt !== undefined) {
        examSyncData.resultReleaseAt = data.resultReleaseAt ? new Date(data.resultReleaseAt) : null;
      }
      if (data.scope !== undefined) {
        examSyncData.scope = data.scope;
      }
      if (data.classId !== undefined) {
        examSyncData.classId = data.classId || null;
      }
      if (data.sessionId !== undefined) {
        examSyncData.sessionId = data.sessionId || null;
      }
      if (data.term !== undefined) {
        examSyncData.term = data.term || null;
      }
      if (data.departmentIds !== undefined) {
        examSyncData.departments = {
          deleteMany: {},
          create: data.departmentIds.filter(Boolean).map(id => ({ departmentId: id })),
        };
      }

      if (Object.keys(examSyncData).length > 0) {
        await prisma.exam.update({
          where: { id: ex.id },
          data: examSyncData
        });
      }
    }
  }

  return updatedPaper;
};

export const addManualQuestionsToPaperService = async ({
  subjectPaperId,
  questions,
}: {
  subjectPaperId: string;
  questions: Array<{
    type: QuestionType;
    question: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctAnswer: string;
    explanation?: string;
    images?: string[];
    imageLabels?: string[];
    marks?: number;
  }>;
}) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
  });

  if (!paper) throw new Error("Subject paper not found");
  if (paper.status === SubjectPaperStatus.PUBLISHED) {
    throw new Error("You cannot edit a published paper");
  }

  for (const q of questions) {
    validateExamQuestionInput({ ...q, marks: q.marks || 1 });
  }

  const existingCount = await prisma.subjectExamQuestion.count({
    where: { subjectPaperId },
  });

  await prisma.subjectExamQuestion.createMany({
    data: questions.map((q, index) => ({
      subjectPaperId,
      type: q.type,
      source: QuestionSource.MANUAL,
      question: q.question,
      optionA: q.optionA || null,
      optionB: q.optionB || null,
      optionC: q.optionC || null,
      optionD: q.optionD || null,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || null,
      images: q.images || [],
      imageLabels: q.imageLabels || [],
      marks: q.marks || 1,
      order: existingCount + index,
    })),
  });

  const all = await prisma.subjectExamQuestion.findMany({
    where: { subjectPaperId },
  });

  const totalMarks = all.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  return prisma.subjectExamPaper.update({
    where: { id: subjectPaperId },
    data: { totalMarks },
    include: { questions: true },
  });
};

export const addAIQuestionsToPaperService = async ({
  subjectPaperId,
  questions,
}: {
  subjectPaperId: string;
  questions: Array<{
    type: QuestionType;
    question: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctAnswer: string;
    explanation?: string;
    images?: string[];
    imageLabels?: string[];
    marks?: number;
  }>;
}) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
  });

  if (!paper) throw new Error("Subject paper not found");
  if (paper.status === SubjectPaperStatus.PUBLISHED) {
    throw new Error("You cannot edit a published paper");
  }

  for (const q of questions) {
    validateExamQuestionInput({ ...q, marks: q.marks || 1 });
  }

  const existingCount = await prisma.subjectExamQuestion.count({
    where: { subjectPaperId },
  });

  await prisma.subjectExamQuestion.createMany({
    data: questions.map((q, index) => ({
      subjectPaperId,
      type: q.type,
      source: QuestionSource.AI,
      question: q.question,
      optionA: q.optionA || null,
      optionB: q.optionB || null,
      optionC: q.optionC || null,
      optionD: q.optionD || null,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || null,
      images: q.images || [],
      imageLabels: q.imageLabels || [],
      marks: q.marks || 1,
      order: existingCount + index,
    })),
  });

  const all = await prisma.subjectExamQuestion.findMany({
    where: { subjectPaperId },
  });

  const totalMarks = all.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  return prisma.subjectExamPaper.update({
    where: { id: subjectPaperId },
    data: { totalMarks },
    include: { questions: true },
  });
};

export const validateSubjectPaperService = async (subjectPaperId: string) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: { questions: true },
  });

  if (!paper) throw new Error("Subject paper not found");
  if (!paper.questions.length) {
    throw new Error("Subject paper must have at least one question");
  }

  for (const q of paper.questions) {
    validateExamQuestionInput({
      type: q.type,
      question: q.question,
      optionA: q.optionA || undefined,
      optionB: q.optionB || undefined,
      optionC: q.optionC || undefined,
      optionD: q.optionD || undefined,
      correctAnswer: q.correctAnswer,
      marks: Number(q.marks),
    });
  }

  // Final check of questions
  const paperWithQuestions = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: {
      questions: true,
      exams: { include: { exam: true } },
      subject: true
    }
  });

  if (!paperWithQuestions) throw new Error("Subject paper not found");

  const updated = await prisma.subjectExamPaper.update({
    where: { id: subjectPaperId },
    data: {
      status: SubjectPaperStatus.APPROVED,
      validatedAt: new Date(),
    },
    include: {
      questions: true,
      exams: { include: { exam: true } },
      subject: true
    },
  });

  // Notify school admins for each linked exam
  for (const link of updated.exams) {
    if (link.exam?.schoolId) {
      const schoolAdmins = await prisma.schoolAdmin.findMany({
        where: {
          schoolId: link.exam.schoolId,
          active: true,
        },
      });

      Promise.all(
        schoolAdmins.map((sa) =>
          createNotification({
            recipientType: "ADMIN",
            recipientId: sa.adminId,
            type: "GENERAL",
            title: "Subject Paper Validated!",
            message: `A subject paper for "${updated.subject?.name || "Unknown"}" in exam "${link.exam?.title || "Unknown"}" has been validated and is ready for publishing.`,
            link: `/dashboard/admin/exams/${link.examId}/papers/${updated.id}`,
            meta: { examId: link.examId, paperId: updated.id },
          })
        )
      ).catch((err) => console.error("Failed to notify admins of paper validation:", err));
    }
  }

  return updated;
};

export const publishSubjectPaperService = async (subjectPaperId: string) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: {
      questions: true,
      exams: { include: { exam: true } }
    },
  });

  if (!paper) throw new Error("Subject paper not found");

  const linkedExams = paper.exams || [];
  const hasMultipleLinkedExams = linkedExams.length > 1;

  // When attached to a single EXAM-category assessment, prevent modifying while that main exam is active.
  // When attached to multiple exams/assessments, allow publishing the subject paper alone.
  if (!hasMultipleLinkedExams) {
    const isLinkedToPublishedExamCategory = linkedExams.some(link =>
      (link.exam.status === AssessmentStatus.PUBLISHED) &&
      link.exam.category === 'EXAM'
    );
    if (isLinkedToPublishedExamCategory) {
      throw new Error("Cannot modify subject paper while the main exam is active");
    }
  }

  if (!paper.questions.length) {
    throw new Error("Subject paper must have at least one question");
  }

  // Perform validation checks before publishing
  for (const q of paper.questions) {
    validateExamQuestionInput({
      type: q.type,
      question: q.question,
      optionA: q.optionA || undefined,
      optionB: q.optionB || undefined,
      optionC: q.optionC || undefined,
      optionD: q.optionD || undefined,
      correctAnswer: q.correctAnswer,
      marks: Number(q.marks),
    });
  }

  const updatedPaper = await prisma.subjectExamPaper.update({
    where: { id: subjectPaperId },
    data: {
      status: SubjectPaperStatus.PUBLISHED,
      validatedAt: paper.validatedAt || new Date(),
      publishedAt: new Date(),
    },
    include: { questions: true, teacher: true },
  });

  // Auto-publish associated non-EXAM main exam ONLY when attached to a single assessment.
  // If attached to more than one exam/CA, the subject paper is published alone and each connected
  // assessment is controlled individually from Settings.
  if (!hasMultipleLinkedExams) {
    const nonExamCategoryExams = linkedExams.filter(link => link.exam.category !== 'EXAM');
    for (const link of nonExamCategoryExams) {
      if (link.exam.status !== AssessmentStatus.PUBLISHED) {
        await prisma.exam.update({
          where: { id: link.examId },
          data: { status: AssessmentStatus.PUBLISHED }
        });
      }
    }
  }

  if (updatedPaper.schoolId) {
    createNotification({
      recipientType: "SCHOOL",
      recipientId: updatedPaper.schoolId,
      type: "GENERAL",
      title: "Subject Paper Published",
      message: `A new subject paper "${updatedPaper.title}" has been published by ${updatedPaper.teacher?.name || 'a teacher'}.`,
    }).catch((err) => console.error("Failed to notify school of paper publication:", err));
  }

  return updatedPaper;
};

export const validateExamService = async (examId: string) => {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      subjectExamPapers: {
        include: { subjectPaper: true }
      },
    },
  });

  if (!exam) throw new Error("Exam not found");
  if (!exam.subjectExamPapers.length) {
    throw new Error("Exam must have at least one subject paper");
  }

  const papers = exam.subjectExamPapers.map(link => link.subjectPaper);

  const unpublished = papers.filter(
    (paper) => paper.status !== SubjectPaperStatus.PUBLISHED
  );

  if (unpublished.length) {
    throw new Error("All subject papers must be published before exam validation");
  }

  const totalMarks = papers.reduce(
    (sum: number, p: any) => sum + Number(p.totalMarks || 0),
    0
  );

  return prisma.exam.update({
    where: { id: examId },
    data: {
      totalMarks,
      validatedAt: new Date(),
    },
    include: {
      subjectExamPapers: {
        include: { subjectPaper: true }
      },
    },
  });
};

export const publishExamService = async (examId: string) => {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      subjectExamPapers: {
        include: { subjectPaper: true }
      },
    },
  });

  if (!exam) throw new Error("Exam not found");
  if (!exam.subjectExamPapers.length) {
    throw new Error("Exam must have at least one subject paper");
  }

  const papers = exam.subjectExamPapers.map(link => link.subjectPaper);

  const unpublished = papers.filter(
    (paper) => paper.status !== SubjectPaperStatus.PUBLISHED
  );

  if (unpublished.length) {
    throw new Error("All subject papers must be published before publishing exam");
  }

  const totalMarks = papers.reduce(
    (sum: number, p: any) => sum + Number(p.totalMarks || 0),
    0
  );

  const updatedExam = await prisma.exam.update({
    where: { id: examId },
    data: {
      status: AssessmentStatus.PUBLISHED,
      validatedAt: exam.validatedAt || new Date(),
      publishedAt: new Date(),
      totalMarks,
    },
    include: { subjectExamPapers: true, teacher: true },
  });

  if (updatedExam.schoolId) {
    createNotification({
      recipientType: "SCHOOL",
      recipientId: updatedExam.schoolId,
      type: "GENERAL",
      title: "New Exam Published",
      message: `The exam "${updatedExam.title}" has been published by ${updatedExam.teacher?.name || 'a teacher'}.`,
    }).catch((err) => console.error("Failed to notify school of exam publication:", err));
  }

  // SCATTER NOTIFICATIONS based on scope and targeting
  const notifyStudents = async () => {
    try {
      let recipientStudentIds: string[] = [];

      if (updatedExam.classId) {
        // Option A: Specific Class
        const enrollments = await prisma.classEnrollment.findMany({
          where: { classId: updatedExam.classId },
          select: { studentId: true },
        });

        const studentIdsInClass = enrollments.map(e => e.studentId);

        // Fetch specific departments if selected
        const examDepts = await prisma.examDepartment.findMany({
          where: { examId: updatedExam.id },
          select: { departmentId: true }
        });
        const deptIds = examDepts.map(ed => ed.departmentId);

        if (deptIds.length > 0) {
          // Only notify students in those departments
          const studentsInDepts = await prisma.student.findMany({
            where: {
              id: { in: studentIdsInClass },
              departmentId: { in: deptIds }
            },
            select: { id: true }
          });
          recipientStudentIds = studentsInDepts.map(s => s.id);
        } else {
          // General exam for the class
          recipientStudentIds = studentIdsInClass;
        }
      } else if (updatedExam.schoolId) {
        // School-wide or Department-wide (if no class is set)
        const examDepts = await prisma.examDepartment.findMany({
          where: { examId: updatedExam.id },
          select: { departmentId: true }
        });
        const deptIds = examDepts.map(ed => ed.departmentId);

        if (deptIds.length > 0) {
          const studentsInDepts = await prisma.student.findMany({
            where: {
              schoolId: updatedExam.schoolId,
              departmentId: { in: deptIds },
              verified: true
            },
            select: { id: true }
          });
          recipientStudentIds = studentsInDepts.map(s => s.id);
        } else {
          // School-wide
          const studentsInSchool = await prisma.student.findMany({
            where: {
              schoolId: updatedExam.schoolId,
              verified: true
            },
            select: { id: true },
          });
          recipientStudentIds = studentsInSchool.map(s => s.id);
        }
      }

      // Remove duplicates just in case
      const uniqueIds = Array.from(new Set(recipientStudentIds));

      if (uniqueIds.length > 0) {
        await Promise.all(
          uniqueIds.map((studentId) =>
            createNotification({
              recipientType: "STUDENT",
              recipientId: studentId,
              type: "GENERAL",
              title: "New Exam Published!",
              message: `A new exam "${updatedExam.title}" matches your target and is now available.`,
              link: `/dashboard/student/exams/${updatedExam.id}`,
              meta: { examId: updatedExam.id },
            })
          )
        );
      }
    } catch (err) {
      console.error("Failed to scatter exam notifications:", err);
    }
  };

  // Run notifications in background (don't block the response)
  notifyStudents();

  return updatedExam;
};

export const updateQuestionService = async (
  questionId: string,
  data: {
    type?: QuestionType;
    question?: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctAnswer?: string;
    explanation?: string;
    images?: string[];
    imageLabels?: string[];
    marks?: number;
  }
) => {
  const existing = await prisma.subjectExamQuestion.findUnique({
    where: { id: questionId },
    include: { subjectPaper: true },
  });

  if (!existing) throw new Error("Question not found");
  if (existing.subjectPaper.status === SubjectPaperStatus.PUBLISHED) {
    throw new Error("You cannot edit questions in a published paper");
  }

  // Validate if we have enough info to validate the full question
  const merged = {
    type: data.type || existing.type,
    question: data.question || existing.question,
    optionA: data.optionA !== undefined ? data.optionA : (existing.optionA || undefined),
    optionB: data.optionB !== undefined ? data.optionB : (existing.optionB || undefined),
    optionC: data.optionC !== undefined ? data.optionC : (existing.optionC || undefined),
    optionD: data.optionD !== undefined ? data.optionD : (existing.optionD || undefined),
    correctAnswer: data.correctAnswer || existing.correctAnswer,
    marks: data.marks !== undefined ? data.marks : Number(existing.marks),
    imageLabels: data.imageLabels !== undefined ? data.imageLabels : (existing.imageLabels || []),
  };

  validateExamQuestionInput(merged);

  const updated = await prisma.subjectExamQuestion.update({
    where: { id: questionId },
    data: {
      type: data.type,
      question: data.question,
      optionA: data.optionA,
      optionB: data.optionB,
      optionC: data.optionC,
      optionD: data.optionD,
      correctAnswer: data.correctAnswer,
      explanation: data.explanation,
      images: data.images,
      imageLabels: data.imageLabels,
      marks: data.marks,
    },
  });

  // Update total marks for the paper
  const all = await prisma.subjectExamQuestion.findMany({
    where: { subjectPaperId: existing.subjectPaperId },
  });
  const totalMarks = all.reduce((sum, q) => sum + Number(q.marks || 0), 0);
  await prisma.subjectExamPaper.update({
    where: { id: existing.subjectPaperId },
    data: { totalMarks },
  });

  return updated;
};

export const deleteQuestionService = async (questionId: string) => {
  const existing = await prisma.subjectExamQuestion.findUnique({
    where: { id: questionId },
    include: { subjectPaper: true },
  });

  if (!existing) throw new Error("Question not found");
  if (existing.subjectPaper.status === SubjectPaperStatus.PUBLISHED) {
    throw new Error("You cannot delete questions from a published paper");
  }

  await prisma.subjectExamQuestion.delete({
    where: { id: questionId },
  });

  // Update total marks for the paper
  const all = await prisma.subjectExamQuestion.findMany({
    where: { subjectPaperId: existing.subjectPaperId },
  });
  const totalMarks = all.reduce((sum, q) => sum + Number(q.marks || 0), 0);
  await prisma.subjectExamPaper.update({
    where: { id: existing.subjectPaperId },
    data: { totalMarks },
  });

  return { success: true };
};

const UPDATABLE_EXAM_FIELDS = [
  "title",
  "description",
  "instructions",
  "startDate",
  "endDate",
  "durationMinutes",
  "allowImmediateResult",
  "allowQuestionReview",
  "resultReleaseAt",
  "shuffleQuestions",
  "scope",
  "mode",
  "classId",
  "sessionId",
  "term",
  "teacherId",
] as const;

export const updateExamService = async (
  examId: string,
  data: {
    title?: string;
    description?: string;
    startDate?: Date | string | null;
    durationMinutes?: number;
    allowImmediateResult?: boolean;
    allowQuestionReview?: boolean;
    resultReleaseAt?: Date | string | null;
    classId?: string | null;
    departmentIds?: string[];
    sessionId?: string | null;
    term?: any | null;
    teacherId?: string | null;
    endDate?: Date | string | null;
  }
) => {
  const existing = await prisma.exam.findUnique({
    where: { id: examId },
  });

  if (!existing) throw new Error("Exam not found");

  // Only exam settings can be changed here. Ownership and lifecycle fields (schoolId, status,
  // publishedAt, validatedAt, ...) are never taken from the request body; publishing has its own endpoints.
  const updateData: any = {};
  for (const key of UPDATABLE_EXAM_FIELDS) {
    if ((data as Record<string, unknown>)[key] !== undefined) {
      updateData[key] = (data as Record<string, unknown>)[key];
    }
  }

  if (data.startDate !== undefined) {
    updateData.startDate = data.startDate ? new Date(data.startDate) : null;
  }
  if (data.resultReleaseAt !== undefined) {
    updateData.resultReleaseAt = data.resultReleaseAt ? new Date(data.resultReleaseAt) : null;
  }
  if (data.endDate !== undefined) {
    updateData.endDate = data.endDate ? new Date(data.endDate) : null;
  }

  // Ensure classId is handled if provided
  if (data.classId !== undefined) {
    updateData.classId = data.classId || null;
  }

  if (data.sessionId !== undefined) {
    updateData.sessionId = data.sessionId || null;
  }
  if (data.term !== undefined) {
    updateData.term = data.term || null;
  }
  if (data.teacherId !== undefined) {
    updateData.teacherId = data.teacherId || null;
  }

  if (data.departmentIds !== undefined) {
    updateData.departments = {
      deleteMany: {}, // Clear existing
      create: data.departmentIds.map((id) => ({ departmentId: id })), // Recreate
    };
  }

  if (data.allowImmediateResult !== undefined) {
    const gradeStatus = data.allowImmediateResult ? GradeStatus.PUBLISHED : GradeStatus.DRAFT;
    await prisma.grade.updateMany({
      where: { examId },
      data: { status: gradeStatus }
    });
  }

  const updatedExam = await prisma.exam.update({
    where: { id: examId },
    data: updateData,
    include: {
      school: true,
      departments: {
        include: { department: true }
      },
      class: true,
      session: true,
      teacher: true,
      subjectExamPapers: {
        include: { subjectPaper: true }
      }
    },
  });

  // ONLY sync exam title/duration/teacher down to linked subject paper for single-paper exams.
  // Multi-paper (COMBINED) exams MUST NOT overwrite individual subject paper names/durations/teachers
  // even when only 1 subject paper is currently attached.
  const SINGLE_PAPER_TYPES = ["QUIZ", "CA", "ASSIGNMENT"];
  const isMultiPaper = updatedExam.mode === ExamMode.COMBINED;
  const isSingle =
    !isMultiPaper &&
    (SINGLE_PAPER_TYPES.includes(updatedExam.category || "") ||
      updatedExam.mode === ExamMode.SINGLE_SUBJECT);

  if (isSingle && updatedExam.subjectExamPapers && updatedExam.subjectExamPapers.length === 1) {
    for (const link of updatedExam.subjectExamPapers) {
      const paper = link.subjectPaper;
      if (!paper) continue;

      const paperSyncData: any = {};
      if (data.title && data.title !== paper.title) paperSyncData.title = data.title;
      if (data.durationMinutes !== undefined && data.durationMinutes !== paper.durationMinutes) {
        paperSyncData.durationMinutes = data.durationMinutes;
      }
      if (data.teacherId !== undefined && data.teacherId !== paper.teacherId) {
        paperSyncData.teacherId = data.teacherId || null;
      }

      if (Object.keys(paperSyncData).length > 0) {
        await prisma.subjectExamPaper.update({
          where: { id: paper.id },
          data: paperSyncData
        });
      }
    }
  }

  return updatedExam;
};

export const reorderQuestionsService = async (
  subjectPaperId: string,
  reorderedIds: string[]
) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
  });

  if (!paper) throw new Error("Subject paper not found");
  if (paper.status === SubjectPaperStatus.PUBLISHED) {
    throw new Error("You cannot reorder questions in a published paper");
  }

  // Verify that all IDs belong to this paper
  const questionCount = await prisma.subjectExamQuestion.count({
    where: {
      id: { in: reorderedIds },
      subjectPaperId,
    },
  });

  if (questionCount !== reorderedIds.length) {
    throw new Error("One or more question IDs are invalid or do not belong to this paper");
  }

  // Use a transaction to update all orders
  await prisma.$transaction(
    reorderedIds.map((id, index) =>
      prisma.subjectExamQuestion.update({
        where: { id },
        data: { order: index },
      })
    )
  );

  return { success: true };
};

export const unpublishExamService = async (examId: string) => {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });

  if (!exam) throw new Error("Exam not found");
  if (exam.status !== AssessmentStatus.PUBLISHED) {
    throw new Error("Only published exams can be unpublished");
  }

  return prisma.exam.update({
    where: { id: examId },
    data: {
      status: AssessmentStatus.DRAFT,
      publishedAt: null,
    },
  });
};

export const unpublishSubjectPaperService = async (subjectPaperId: string) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: { exams: { include: { exam: true } } },
  });

  if (!paper) throw new Error("Subject paper not found");

  const linkedExams = paper.exams || [];
  const hasMultipleLinkedExams = linkedExams.length > 1;

  // When attached to a single EXAM-category assessment, prevent modifying while that main exam is active.
  // When attached to multiple exams/assessments, allow unpublishing the subject paper alone.
  if (!hasMultipleLinkedExams) {
    const isLinkedToPublishedExamCategory = linkedExams.some(link =>
      (link.exam.status === AssessmentStatus.PUBLISHED) &&
      link.exam.category === 'EXAM'
    );
    if (isLinkedToPublishedExamCategory) {
      throw new Error("Cannot modify subject paper while the main exam is active");
    }
  }

  // Can unpublish if it's APPROVED or PUBLISHED
  if (paper.status !== SubjectPaperStatus.APPROVED && paper.status !== SubjectPaperStatus.PUBLISHED) {
    throw new Error("Only approved or published papers can be unpublished");
  }

  const updatedPaper = await prisma.subjectExamPaper.update({
    where: { id: subjectPaperId },
    data: {
      status: SubjectPaperStatus.DRAFT,
      publishedAt: null,
      validatedAt: null,
    },
  });

  // Auto-unpublish associated non-EXAM main exam ONLY when attached to a single assessment.
  if (!hasMultipleLinkedExams) {
    const nonExamCategoryExams = linkedExams.filter(link => link.exam.category !== 'EXAM');
    for (const link of nonExamCategoryExams) {
      if (link.exam.status === AssessmentStatus.PUBLISHED) {
        await prisma.exam.update({
          where: { id: link.examId },
          data: { status: AssessmentStatus.DRAFT }
        });
      }
    }
  }

  return updatedPaper;
};

export const deleteSubjectPaperService = async (subjectPaperId: string) => {
  const paper = await prisma.subjectExamPaper.findUnique({
    where: { id: subjectPaperId },
    include: {
      questions: {
        include: {
          answers: true,
        }
      },
      examAttempts: true,
      grades: true,
    }
  });

  if (!paper) throw new Error("Subject paper not found");

  if (paper.examAttempts && paper.examAttempts.length > 0) {
    throw new Error("Cannot delete a paper that has student attempts. Try unpublishing it instead.");
  }

  return prisma.$transaction(async (tx) => {
    // 1. Remove exam links so FK exam_subject_papers_subjectPaperId_fkey is not violated
    await tx.examSubjectPaper.deleteMany({
      where: { subjectPaperId },
    });

    // 2. Remove question answers if any exist
    const questionIds = paper.questions.map(q => q.id);
    if (questionIds.length > 0) {
      await tx.subjectExamAnswer.deleteMany({
        where: { questionId: { in: questionIds } },
      });
      // 3. Remove questions
      await tx.subjectExamQuestion.deleteMany({
        where: { subjectPaperId },
      });
    }

    // 4. Remove any draft/manual grades referencing this paper
    await tx.grade.deleteMany({
      where: { subjectPaperId },
    });

    // 5. Finally delete the subject paper
    return tx.subjectExamPaper.delete({
      where: { id: subjectPaperId },
    });
  });
};

export const deleteExamService = async (examId: string, options?: { deletePapers?: boolean; paperIds?: string[] }) => {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      subjectExamPapers: {
        include: {
          subjectPaper: {
            include: {
              examAttempts: true,
              exams: true,
              questions: true,
            }
          }
        }
      }
    }
  });

  if (!exam) throw new Error("Exam not found");

  // Check if any paper in the exam has student attempts
  const hasAttempts = (exam.subjectExamPapers as any[]).some(link =>
    link.subjectPaper.examAttempts && link.subjectPaper.examAttempts.length > 0
  );
  if (hasAttempts) {
    throw new Error("Cannot delete an exam that has student attempts. Try unpublishing it instead.");
  }

  const deletePapers = options?.deletePapers ?? true;
  const targetPaperIds = options?.paperIds;

  return prisma.$transaction(async (tx) => {
    // 1. Remove exam department connections
    await tx.examDepartment.deleteMany({
      where: { examId },
    });

    // 2. Remove exam subject connections if any
    await tx.examSubject.deleteMany({
      where: { examId },
    });

    // 3. Remove any draft grades linked directly to this exam
    await tx.grade.deleteMany({
      where: { examId },
    });

    // 4. Find all exam attempts for this exam to cascade clean child records
    const attempts = await tx.examAttempt.findMany({
      where: { examId },
      select: { id: true }
    });
    const attemptIds = attempts.map(a => a.id);

    if (attemptIds.length > 0) {
      // Find subject exam attempts under these attempts
      const subjectAttempts = await tx.subjectExamAttempt.findMany({
        where: { examAttemptId: { in: attemptIds } },
        select: { id: true }
      });
      const subjectAttemptIds = subjectAttempts.map(sa => sa.id);

      if (subjectAttemptIds.length > 0) {
        await tx.subjectExamAnswer.deleteMany({
          where: { subjectExamAttemptId: { in: subjectAttemptIds } },
        });
        await tx.grade.deleteMany({
          where: { subjectExamAttemptId: { in: subjectAttemptIds } },
        });
        await tx.subjectExamAttempt.deleteMany({
          where: { id: { in: subjectAttemptIds } },
        });
      }

      await tx.grade.deleteMany({
        where: { examAttemptId: { in: attemptIds } },
      });

      await tx.examAttempt.deleteMany({
        where: { id: { in: attemptIds } },
      });
    }

    // 4. Identify papers to delete
    const papersToDelete: string[] = [];
    for (const link of exam.subjectExamPapers) {
      const p = link.subjectPaper;
      const shouldCheck = !targetPaperIds || targetPaperIds.includes(p.id);
      if (deletePapers && shouldCheck) {
        // If this paper is only linked to this exam (or user requested to delete it), clean it up
        if (p.exams.length <= 1 || targetPaperIds?.includes(p.id)) {
          papersToDelete.push(p.id);
        }
      }
    }

    // 5. Delete junction links first
    await tx.examSubjectPaper.deleteMany({
      where: { examId },
    });

    // 6. Delete papers and their questions/answers if marked for deletion
    if (papersToDelete.length > 0) {
      // Find all questions under these papers
      const questions = await tx.subjectExamQuestion.findMany({
        where: { subjectPaperId: { in: papersToDelete } },
        select: { id: true },
      });
      const questionIds = questions.map(q => q.id);

      if (questionIds.length > 0) {
        await tx.subjectExamAnswer.deleteMany({
          where: { questionId: { in: questionIds } },
        });
        await tx.subjectExamQuestion.deleteMany({
          where: { subjectPaperId: { in: papersToDelete } },
        });
      }

      await tx.grade.deleteMany({
        where: { subjectPaperId: { in: papersToDelete } },
      });

      await tx.subjectExamPaper.deleteMany({
        where: { id: { in: papersToDelete } },
      });
    }

    // 7. Finally delete the exam record
    return tx.exam.delete({
      where: { id: examId },
    });
  });
};
