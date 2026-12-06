import { AssessmentStatus, ExamDeviceChangePolicy } from "@prisma/client";
import prisma, { withRetry } from "../../config/database";
import { getOrLoad } from "../../utils/platform-cache";

/**
 * Data that is identical for every student in an exam, cached per backend instance
 * (docs/EXAM_HALL_MODE.md, 10.1). Exam / paper / question writes clear these namespaces
 * through the Prisma write hook (utils/platform-cache.ts), so TTLs only bound staleness for
 * writes made by another instance. Answer keys are never loaded into the paper set.
 */

const HALL_EXAM_TTL_MS = 60_000;
const LIVE_EXAMS_TTL_MS = 30_000;
const PAPER_SET_TTL_MS = 5 * 60_000;

export interface HallExam {
  id: string;
  title: string;
  category: string;
  status: AssessmentStatus;
  schoolId: string | null;
  classId: string | null;
  className: string | null;
  subjectId: string | null;
  teacherId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  durationMinutes: number | null;
  requiresAccessCode: boolean;
  accessCodeSecret: string | null;
  deviceChangePolicy: ExamDeviceChangePolicy;
  shuffleQuestions: boolean;
  departmentIds: string[];
  papers: Array<{
    id: string;
    title: string | null;
    subjectId: string | null;
    subjectName: string | null;
    teacherId: string | null;
    durationMinutes: number | null;
    totalMarks: number;
    questionCount: number;
  }>;
  /** Exam duration, or the sum of its papers' durations, in minutes (0 = untimed). */
  effectiveDurationMinutes: number;
  totalMarks: number;
}

const loadHallExam = async (examId: string): Promise<HallExam | null> => {
  // The code secret is omitted from every Prisma exam query (config/database.ts), so read it raw.
  const secretRows = withRetry(
    () => prisma.$queryRaw<Array<{ accessCodeSecret: string | null }>>`
      SELECT "accessCodeSecret" FROM "exams" WHERE "id" = ${examId}
    `,
    "examHall.loadHallExam.secret",
  );
  const exam = await withRetry(
    () =>
      prisma.exam.findUnique({
        where: { id: examId },
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          schoolId: true,
          classId: true,
          subjectId: true,
          teacherId: true,
          startDate: true,
          endDate: true,
          durationMinutes: true,
          requiresAccessCode: true,
          deviceChangePolicy: true,
          shuffleQuestions: true,
          class: { select: { name: true, section: true } },
          departments: { select: { departmentId: true } },
          subjectExamPapers: {
            orderBy: { createdAt: "asc" },
            select: {
              subjectPaper: {
                select: {
                  id: true,
                  title: true,
                  subjectId: true,
                  teacherId: true,
                  durationMinutes: true,
                  totalMarks: true,
                  subject: { select: { name: true } },
                  _count: { select: { questions: true } },
                },
              },
            },
          },
        },
      }),
    "examHall.loadHallExam",
  );
  const accessCodeSecret = (await secretRows)[0]?.accessCodeSecret ?? null;
  if (!exam) return null;

  const papers = exam.subjectExamPapers.map(({ subjectPaper: p }) => ({
    id: p.id,
    title: p.title,
    subjectId: p.subjectId,
    subjectName: p.subject?.name ?? null,
    teacherId: p.teacherId,
    durationMinutes: p.durationMinutes,
    totalMarks: Number(p.totalMarks || 0),
    questionCount: p._count.questions,
  }));

  const effectiveDurationMinutes =
    exam.durationMinutes && exam.durationMinutes > 0
      ? exam.durationMinutes
      : papers.reduce((sum, p) => sum + Number(p.durationMinutes || 0), 0);

  return {
    id: exam.id,
    title: exam.title,
    category: exam.category,
    status: exam.status,
    schoolId: exam.schoolId,
    classId: exam.classId,
    className: exam.class ? `${exam.class.name}${exam.class.section ? ` ${exam.class.section}` : ""}` : null,
    subjectId: exam.subjectId,
    teacherId: exam.teacherId,
    startDate: exam.startDate,
    endDate: exam.endDate,
    durationMinutes: exam.durationMinutes,
    requiresAccessCode: exam.requiresAccessCode,
    accessCodeSecret,
    deviceChangePolicy: exam.deviceChangePolicy,
    shuffleQuestions: exam.shuffleQuestions,
    departmentIds: exam.departments.map((d) => d.departmentId),
    papers,
    effectiveDurationMinutes,
    totalMarks: papers.reduce((sum, p) => sum + p.totalMarks, 0),
  };
};

export const getHallExam = (examId: string) =>
  getOrLoad("HallExam", `exam:${examId}`, () => loadHallExam(examId), HALL_EXAM_TTL_MS);

/** True while the exam accepts new entries (published and inside its start/end window). */
export const isExamLive = (exam: Pick<HallExam, "status" | "startDate" | "endDate">, nowMs = Date.now()) =>
  exam.status === AssessmentStatus.PUBLISHED &&
  (!exam.startDate || exam.startDate.getTime() <= nowMs) &&
  (!exam.endDate || exam.endDate.getTime() >= nowMs);

/** Ids of supervised, published exams of a school whose window includes now (or starts within 12h). */
export const getSupervisedExamIdsForSchool = (schoolId: string) =>
  getOrLoad(
    "HallExam",
    `school:${schoolId}`,
    async () => {
      const now = new Date();
      const rows = await withRetry(
        () =>
          prisma.exam.findMany({
            where: {
              schoolId,
              requiresAccessCode: true,
              status: AssessmentStatus.PUBLISHED,
              AND: [
                { OR: [{ endDate: null }, { endDate: { gte: now } }] },
                { OR: [{ startDate: null }, { startDate: { lte: new Date(now.getTime() + 12 * 3600_000) } }] },
              ],
            },
            select: { id: true },
            take: 100,
          }),
        "examHall.supervisedExamsForSchool",
      );
      return rows.map((r) => r.id);
    },
    LIVE_EXAMS_TTL_MS,
  );

// ─── Paper set (questions without answer keys) ───────────────────────────────

export interface HallQuestion {
  id: string;
  type: string;
  question: string;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  marks: number;
  order: number;
  images: string[];
  imageLabels: string[];
}

export interface HallPaper {
  id: string;
  title: string | null;
  instructions: string | null;
  durationMinutes: number | null;
  totalMarks: number;
  readingContent: string | null;
  images: string[];
  imageLabels: string[];
  subject: { id: string; name: string } | null;
  questions: HallQuestion[];
}

export interface HallPaperSet {
  examId: string;
  papers: HallPaper[];
  /** questionId → subjectPaperId, for validating saved answers without a query. */
  questionPaper: Map<string, string>;
}

const loadPaperSet = async (examId: string): Promise<HallPaperSet> => {
  const links = await withRetry(
    () =>
      prisma.examSubjectPaper.findMany({
        where: { examId },
        orderBy: { createdAt: "asc" },
        select: {
          subjectPaper: {
            select: {
              id: true,
              title: true,
              instructions: true,
              durationMinutes: true,
              totalMarks: true,
              readingContent: true,
              images: true,
              imageLabels: true,
              subject: { select: { id: true, name: true } },
              // Answer keys (correctAnswer, explanation) are deliberately not selected.
              questions: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  type: true,
                  question: true,
                  optionA: true,
                  optionB: true,
                  optionC: true,
                  optionD: true,
                  marks: true,
                  order: true,
                  images: true,
                  imageLabels: true,
                },
              },
            },
          },
        },
      }),
    "examHall.loadPaperSet",
  );

  const questionPaper = new Map<string, string>();
  const papers: HallPaper[] = links.map(({ subjectPaper: p }) => {
    for (const q of p.questions) questionPaper.set(q.id, p.id);
    return {
      ...p,
      totalMarks: Number(p.totalMarks || 0),
      questions: p.questions.map((q) => ({ ...q, type: String(q.type), marks: Number(q.marks || 0) })),
    };
  });
  return { examId, papers, questionPaper };
};

export const getPaperSet = (examId: string) =>
  getOrLoad("HallPaperSet", `exam:${examId}`, () => loadPaperSet(examId), PAPER_SET_TTL_MS);

/** Deterministic per-attempt shuffle (no query). Returns a new array. */
export const shuffleForAttempt = <T>(items: T[], seedStr: string): T[] => {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed << 5) - seed + seedStr.charCodeAt(i);
    seed |= 0;
  }
  const rand = () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };
  const out = [...items];
  for (let m = out.length; m > 0; ) {
    const i = Math.floor(rand() * m--);
    [out[m], out[i]] = [out[i], out[m]];
  }
  return out;
};
