import prisma from "../../config/database";

export const getExamRankingService = async ({
  examId,
}: {
  examId: string;
}) => {
  const attempts = await prisma.examAttempt.findMany({
    where: {
      examId,
      status: "SCORED",
    },
    include: {
      student: true,
    },
    orderBy: [
      { totalScore: "desc" },
      { submittedAt: "asc" },
    ],
  });

  return attempts.map((attempt, index) => ({
    rank: index + 1,
    studentId: attempt.studentId,
    studentName: attempt.student.name,
    score: attempt.totalScore,
    totalMarks: attempt.totalMarks,
    submittedAt: attempt.submittedAt,
  }));
};

export const getClassExamAnalyticsService = async ({
  examId,
  classId,
}: {
  examId: string;
  classId: string;
}) => {
  const enrollments = await prisma.classEnrollment.findMany({
    where: { classId },
    select: { studentId: true },
  });

  const studentIds = enrollments.map((e) => e.studentId);

  const attempts = await prisma.examAttempt.findMany({
    where: {
      examId,
      studentId: { in: studentIds },
      status: "SCORED",
    },
    include: {
      student: true,
    },
  });

  const count = attempts.length;
  const average =
    count > 0
      ? attempts.reduce((sum, a) => sum + Number(a.totalScore || 0), 0) / count
      : 0;

  const highest =
    count > 0 ? Math.max(...attempts.map((a) => Number(a.totalScore || 0))) : 0;
  const lowest =
    count > 0 ? Math.min(...attempts.map((a) => Number(a.totalScore || 0))) : 0;

  return {
    classId,
    examId,
    totalParticipants: count,
    averageScore: average,
    highestScore: highest,
    lowestScore: lowest,
    rankings: attempts
      .sort((a, b) => Number(b.totalScore) - Number(a.totalScore))
      .map((attempt, index) => ({
        rank: index + 1,
        studentId: attempt.studentId,
        studentName: attempt.student.name,
        score: attempt.totalScore,
      })),
  };
};

export const getDepartmentExamAnalyticsService = async ({
  examId,
  departmentId,
}: {
  examId: string;
  departmentId: string;
}) => {
  const attempts = await prisma.examAttempt.findMany({
    where: {
      examId,
      status: "SCORED",
    },
    include: {
      student: true,
    },
  });

  const count = attempts.length;
  const average =
    count > 0
      ? attempts.reduce((sum, a) => sum + Number(a.totalScore || 0), 0) / count
      : 0;

  return {
    departmentId,
    examId,
    totalParticipants: count,
    averageScore: average,
    rankings: attempts
      .sort((a, b) => Number(b.totalScore) - Number(a.totalScore))
      .map((attempt, index) => ({
        rank: index + 1,
        studentId: attempt.studentId,
        studentName: attempt.student.name,
        score: attempt.totalScore,
      })),
  };
};

export const getSessionExamAnalyticsService = async ({
  sessionId,
}: {
  sessionId: string;
}) => {
  const exams = await prisma.exam.findMany({
    where: { sessionId },
    include: {
      subjectExamPapers: true,
      _count: true,
    },
  });

  return exams.map((exam) => ({
    examId: exam.id,
    title: exam.title,
    status: exam.status,
    totalMarks: exam.totalMarks,
  }));
};

export const getStudentGlobalStatsService = async ({
  studentId,
}: {
  studentId: string;
}) => {
  // Independent queries run in pairs (at most 2 pooled connections per request),
  // and only the columns/aggregates the response needs are fetched.

  // Stage 1: primary class + the student's school and class memberships
  const [enrollment, student] = await Promise.all([
    prisma.classEnrollment.findFirst({
      where: { studentId },
      select: { classId: true },
    }),
    prisma.student.findUnique({
      where: { id: studentId },
      select: { schoolId: true, classes: { select: { classId: true } } },
    }),
  ]);

  const classId = enrollment?.classId;

  // Stage 2: the student's own scored attempts (two numeric columns) + class size
  const [studentAttempts, classSize] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { studentId, status: "SCORED" },
      select: { totalScore: true, totalMarks: true },
    }),
    classId ? prisma.classEnrollment.count({ where: { classId } }) : Promise.resolve(0),
  ]);

  const completedCount = studentAttempts.length;
  const totalScore = studentAttempts.reduce((sum, a) => sum + Number(a.totalScore || 0), 0);
  const totalPossible = studentAttempts.reduce((sum, a) => sum + Number(a.totalMarks || 1), 0);
  const averageScore = totalPossible > 0 ? (totalScore / totalPossible) * 100 : 0;

  // 4. Upcoming count inputs
  // (We'll count published exams for student's connected classes or school-wide that have no started attempt)
  const studentClassIds = student?.classes?.map(c => c.classId) || (classId ? [classId] : []);
  const resolvedSchoolId = student?.schoolId;

  const upcomingOr: any[] = [];
  if (studentClassIds.length > 0) {
    upcomingOr.push({ classId: { in: studentClassIds } });
  }
  if (resolvedSchoolId) {
    upcomingOr.push({ schoolId: resolvedSchoolId, scope: "SCHOOL", classId: null });
  }

  // Stage 3: per-student score totals for the class (one row per student) + upcoming exams
  const [classTotals, upcomingExamsCount] = await Promise.all([
    classId
      ? prisma.examAttempt.groupBy({
          by: ["studentId"],
          where: {
            status: "SCORED",
            student: { classes: { some: { classId } } },
          },
          _sum: { totalScore: true },
        })
      : Promise.resolve([]),
    upcomingOr.length > 0
      ? prisma.exam.count({
          where: {
            status: "PUBLISHED",
            OR: upcomingOr,
            examAttempts: { none: { studentId } },
            startDate: { gte: new Date() },
          },
        })
      : Promise.resolve(0),
  ]);

  // 3. Rank in class by total points
  let overallRank = 0;
  let totalStudentsInClass = 0;

  if (classId) {
    totalStudentsInClass = classSize;

    const sortedStudents = classTotals
      .map((t) => [t.studentId, Number(t._sum.totalScore || 0)] as [string, number])
      .sort(([, a], [, b]) => b - a);

    const rankIndex = sortedStudents.findIndex(([id]) => id === studentId);
    overallRank = rankIndex !== -1 ? rankIndex + 1 : 0;
  }

  return {
    studentId,
    classId,
    completedCount,
    upcomingCount: upcomingExamsCount,
    averageScore: Math.round(averageScore),
    overallRank,
    totalStudentsInClass,
    // Basic trend mock for now
    trend: {
        value: "+2.1%",
        color: "green"
    }
  };
};
