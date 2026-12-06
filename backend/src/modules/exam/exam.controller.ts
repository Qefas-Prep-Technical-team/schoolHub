import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import prisma from "../../config/database";
import {
  addAIQuestionsToPaperService,
  addManualQuestionsToPaperService,
  createExamService,
  createSubjectPaperService,
  getExamByIdService,
  getExamPapersService,
  getSubjectPaperByIdService,
  publishExamService,
  publishSubjectPaperService,
  updateQuestionService,
  deleteQuestionService,
  validateExamService,
  validateSubjectPaperService,
  updateExamService,
  deleteExamService,
  getSubjectPapersService,
  linkSubjectPaperToExamService,
  getExamsService,
  reorderQuestionsService,
  unpublishExamService,
  unpublishSubjectPaperService,
  deleteSubjectPaperService,
  unlinkSubjectPaperService,
  updateSubjectPaperService,
} from "./exam.service";
import { canManageExam, canManageSubjectPaper } from "./exam.permissions";
import { canTeacherManageSubject } from "../academic/teacher-subject.permissions";
import { handleError } from "../../utils/error-handler";
import { createNotification } from "../notification/notification.service";
export { getExams } from "./controllers/exam-list.controller";

export const getExamById = async (req: Request, res: Response) => {
  try {
    // Allow teachers, admins, students, and parents to fetch exam details
    const userType = req.user?.userType?.toUpperCase();
    if (!req.user || !['TEACHER', 'ADMIN', 'STUDENT', 'PARENT'].includes(userType as string)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role' });
    }
    if (userType === 'TEACHER' && !req.user.schoolId) {
      return res.status(403).json({ success: false, message: 'You are not connected to a school.' });
    }

    // Answer keys are for staff only. Students and parents see answers through the
    // review/result endpoints, which respect the result release rules.
    const data = await getExamByIdService(
      req.params.id as string,
      req.user?.userType === UserRole.STUDENT || req.user?.userType === UserRole.PARENT
    );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Exam not found",
      });
    }

    // For students: verify exam access permissions
    if (userType === 'STUDENT') {
      const student = await prisma.student.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          schoolId: true,
          departmentId: true,
          classes: { select: { classId: true } }
        }
      });

      if (!student) {
        return res.status(403).json({ success: false, message: 'Student record not found' });
      }

      // If exam is school-specific, student must belong to the school
      if (data.schoolId && student.schoolId && data.schoolId !== student.schoolId) {
        return res.status(403).json({ success: false, message: 'Forbidden: This exam belongs to another institution' });
      }

      // If exam has no class or department attached, check if it matches a subject assigned to the student's department
      const hasNoClass = !data.classId;
      const hasNoDepartments = !data.departments || data.departments.length === 0;

      if (hasNoClass && hasNoDepartments && student.departmentId) {
        // Find subjects belonging to student's department
        const deptSubjects = await prisma.departmentSubject.findMany({
          where: { departmentId: student.departmentId },
          select: { subjectId: true },
        });
        const deptSubjectIds = deptSubjects.map((ds) => ds.subjectId);

        // Check single subject or multi-paper subject matching
        const examSubjId = data.subjectId;
        const examPaperSubjIds = (data.subjectExamPapers || []).map((p: any) => p.subjectPaper?.subjectId).filter(Boolean);
        const allExamSubjectIds = [examSubjId, ...examPaperSubjIds].filter(Boolean);

        const matchesDeptSubject = allExamSubjectIds.some((sId: string) => deptSubjectIds.includes(sId));
        if (!matchesDeptSubject && allExamSubjectIds.length > 0) {
          return res.status(403).json({ success: false, message: 'Forbidden: This assessment is not in your department curriculum' });
        }
      } else if (data.classId) {
        // If the exam is connected to a specific class, student must be enrolled in that class
        const isEnrolled = student.classes?.some(c => c.classId === data.classId);
        if (!isEnrolled) {
          return res.status(403).json({ success: false, message: 'Forbidden: This exam is not designated for your class' });
        }
      }
    }

    // Supervised exams (Exam Hall Mode): questions are only served through the exam session.
    // Students and parents get placeholders, so counts and paper structure still show on the detail page.
    if ((userType === 'STUDENT' || userType === 'PARENT') && (data as any).requiresAccessCode) {
      (data as any).subjectExamPapers.forEach((paper: any) => {
        paper.readingContent = null;
        paper.images = [];
        paper.imageLabels = [];
        paper.questions = (paper.questions || []).map((q: any) => ({
          id: q.id,
          type: q.type,
          marks: q.marks,
          order: q.order,
          question: "",
          optionA: null,
          optionB: null,
          optionC: null,
          optionD: null,
          correctAnswer: "",
          explanation: "",
          images: [],
          imageLabels: [],
        }));
      });
    }

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamById");
  }
};

export const getExamPapers = async (req: Request, res: Response) => {
  try {
    // Only teachers and admins connected to a school may list papers
    const userType = req.user?.userType?.toUpperCase();
    if (!req.user || !['TEACHER', 'ADMIN'].includes(userType as string)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role' });
    }
    if (userType === 'TEACHER' && !req.user.schoolId) {
      return res.status(403).json({ success: false, message: 'You are not connected to a school.' });
    }

    const data = await getExamPapersService(
      req.params.id as string,
      req.user?.schoolId,
      req.user
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getExamPapers");
  }
};

export const getSubjectPaperById = async (req: Request, res: Response) => {
  try {
    // Only teachers and admins connected to a school may fetch a paper
    const userType = req.user?.userType?.toUpperCase();
    if (!req.user || !['TEACHER', 'ADMIN'].includes(userType as string)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role' });
    }
    if (userType === 'TEACHER' && !req.user.schoolId) {
      return res.status(403).json({ success: false, message: 'You are not connected to a school.' });
    }

    const data = await getSubjectPaperByIdService(
      req.params.paperId as string,
      req.user
    );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Subject paper not found",
      });
    }

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_PREVIEW") {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to preview this paper until the exam ends.",
      });
    }
    if (error.message === "FORBIDDEN_TENANT") {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this paper.",
      });
    }
    return handleError(res, error, "exam.getSubjectPaperById");
  }
};

export { createExam } from "./controllers/exam-create.controller";

export const createSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { subjectId, teacherId: bodyTeacherId, title, instructions, durationMinutes, readingContent, schoolId: bodySchoolId, creationMode, category } = req.body;

    const isPersonal = (bodySchoolId as string) === req.user?.id;
    const rawSchoolId = bodySchoolId && bodySchoolId !== "default-tenant-id" ? bodySchoolId : req.user?.schoolId;
    const schoolId = isPersonal ? null : (rawSchoolId && rawSchoolId !== "default-tenant-id" ? rawSchoolId : null);
    // Security: If teacher, always use their own id as teacherId; if admin, never pass admin's own id as teacherId
    const teacherId =
      req.user?.userType === UserRole.TEACHER
        ? req.user.id
        : bodyTeacherId && bodyTeacherId !== req.user?.id
          ? bodyTeacherId
          : undefined;

    if (!req.params.id && !schoolId && !isPersonal) {
      throw new Error("schoolId is required for standalone papers");
    }

    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({
        success: false,
        message: "Only admins and teachers can create subject papers",
      });
    }

    if (req.user.userType === UserRole.TEACHER) {
      // Standalone paper check: if no exam ID, we skip canManageExam but still check subject permissions
      if (req.params.id && req.params.id !== 'none') {
        const examAllowed = await canManageExam({
          userId: req.user.id,
          userType: req.user.userType,
          examId: req.params.id as string,
        });

        if (!examAllowed) {
          return res.status(403).json({
            success: false,
            message: "You are not allowed to manage this exam",
          });
        }
        // When creating a paper for an exam they can already manage,
        // skip the subject-level check — exam ownership is sufficient.
      } else if (subjectId) {
        // Standalone paper (no examId): check subject permissions
        const canManageSubject = await canTeacherManageSubject({
          teacherId: req.user.id,
          subjectId,
          schoolId: schoolId || undefined,
        });

        if (!canManageSubject) {
          return res.status(403).json({
            success: false,
            message: "You are not allowed to create a paper for this subject",
          });
        }
      }
    }

    const data = await createSubjectPaperService({
      examId: req.params.id === 'none' || !req.params.id ? undefined : req.params.id as string,
      subjectId,
      schoolId,
      teacherId,
      title,
      instructions,
      durationMinutes,
      readingContent,
      creationMode,
      category,
    });

    return res.status(201).json({
      success: true,
      message: "Subject paper created successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.createSubjectPaper");
  }
};

export const updateSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;
    const {
      title,
      instructions,
      durationMinutes,
      readingContent,
      subjectId,
      teacherId,
      images,
      imageLabels,
      category,
      startDate,
      endDate,
      allowImmediateResult,
      allowQuestionReview,
      resultReleaseAt,
      scope,
      classId,
      departmentIds,
      sessionId,
      term,
      examDescription
    } = req.body;

    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this subject paper",
      });
    }

    const data = await updateSubjectPaperService(paperId as string, {
      title,
      instructions,
      durationMinutes,
      readingContent,
      subjectId,
      teacherId,
      images,
      imageLabels,
      category,
      startDate,
      endDate,
      allowImmediateResult,
      allowQuestionReview,
      resultReleaseAt,
      scope,
      classId,
      departmentIds,
      sessionId,
      term,
      examDescription,
    });

    return res.status(200).json({
      success: true,
      message: "Subject paper updated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.updateSubjectPaper");
  }
};

export const addManualQuestionsToPaper = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: req.params.paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this subject paper",
      });
    }

    const data = await addManualQuestionsToPaperService({
      subjectPaperId: req.params.paperId as string,
      questions: req.body.questions || [],
    });

    return res.status(200).json({
      success: true,
      message: "Manual questions added successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.addManualQuestionsToPaper");
  }
};

export const addAIQuestionsToPaper = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: req.params.paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this subject paper",
      });
    }

    const data = await addAIQuestionsToPaperService({
      subjectPaperId: req.params.paperId as string,
      questions: req.body.questions || [],
    });

    return res.status(200).json({
      success: true,
      message: "AI questions added successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.addAIQuestionsToPaper");
  }
};

export const validateSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;

    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    // Fetch paper to check ownership/permissions
    const paper = await getSubjectPaperByIdService(paperId as string);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Subject paper not found" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to validate this subject paper",
      });
    }

    // Note: Admin from the same school is inherently allowed by current logic, 
    // but we could add more strict school-matching here if needed.

    const data = await validateSubjectPaperService(paperId as string);

    return res.status(200).json({
      success: true,
      message: "Subject paper validated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.validateSubjectPaper");
  }
};

export const publishSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;

    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    // Fetch paper to check ownership/permissions
    const paper = await getSubjectPaperByIdService(paperId as string);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Subject paper not found" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to publish this subject paper",
      });
    }

    const data = await publishSubjectPaperService(paperId as string);
    return res.status(200).json({
      success: true,
      message: "Subject paper published successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.publishSubjectPaper");
  }
};

export const validateExam = async (req: Request, res: Response) => {
  try {
    const data = await validateExamService(req.params.id as string);
    return res.status(200).json({
      success: true,
      message: "Exam validated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.validateExam");
  }
};

export const publishExam = async (req: Request, res: Response) => {
  try {
    const data = await publishExamService(req.params.id as string);
    return res.status(200).json({
      success: true,
      message: "Exam published successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.publishExam");
  }
};

export const updateQuestion = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const data = await updateQuestionService(req.params.questionId as string, req.body);

    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.updateQuestion");
  }
};

export const deleteQuestion = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    await deleteQuestionService(req.params.questionId as string);

    return res.status(200).json({
      success: true,
      message: "Question deleted successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "exam.deleteQuestion");
  }
};

export const updateExam = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const allowed = await canManageExam({
      userId: req.user.id,
      userType: req.user.userType,
      examId: req.params.id as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this exam",
      });
    }

    const data = await updateExamService(req.params.id as string, req.body);

    return res.status(200).json({
      success: true,
      message: "Exam updated successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.updateExam");
  }
};

export const reorderQuestions = async (req: Request, res: Response) => {
  try {
    if (!req.user || ![UserRole.ADMIN, UserRole.TEACHER].includes(req.user.userType)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const { paperId } = req.params;
    const { reorderedIds } = req.body;

    if (!Array.isArray(reorderedIds)) {
      return res.status(400).json({ success: false, message: "reorderedIds must be an array" });
    }

    await reorderQuestionsService(paperId as string, reorderedIds);

    return res.status(200).json({
      success: true,
      message: "Questions reordered successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "exam.reorderQuestions");
  }
};
export const unpublishExam = async (req: Request, res: Response) => {
  try {
    if (!req.user || req.user.userType !== UserRole.ADMIN) {
      return res.status(403).json({ success: false, message: "Only admins can unpublish exams" });
    }

    const data = await unpublishExamService(req.params.id as string);
    return res.status(200).json({
      success: true,
      message: "Exam unpublished successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.unpublishExam");
  }
};

export const unpublishSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const paper = await getSubjectPaperByIdService(paperId as string);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Subject paper not found" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this subject paper",
      });
    }

    const data = await unpublishSubjectPaperService(paperId as string);
    return res.status(200).json({
      success: true,
      message: "Subject paper unpublished successfully",
      data,
    });
  } catch (error: any) {
    return handleError(res, error, "exam.unpublishSubjectPaper");
  }
};

export const deleteSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const paper = await getSubjectPaperByIdService(paperId as string);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Subject paper not found" });
    }

    const allowed = await canManageSubjectPaper({
      userId: req.user.id,
      userType: req.user.userType,
      subjectPaperId: paperId as string,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to manage this subject paper",
      });
    }

    await deleteSubjectPaperService(paperId as string);
    return res.status(200).json({
      success: true,
      message: "Subject paper deleted successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "exam.deleteSubjectPaper");
  }
};

export const deleteExam = async (req: Request, res: Response) => {
  try {
    const examId = req.params.id as string;
    const user = req.user;

    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    // Fetch the exam to check ownership and get school info
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      select: { id: true, title: true, teacherId: true, schoolId: true, teacher: { select: { name: true } } },
    });

    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found" });
    }

    const deletePapers = req.body?.deletePapers !== undefined
      ? Boolean(req.body.deletePapers)
      : req.query?.deletePapers !== undefined
        ? req.query.deletePapers === "true"
        : true;
    const paperIds = Array.isArray(req.body?.paperIds)
      ? req.body.paperIds
      : typeof req.query?.paperIds === "string"
        ? (req.query.paperIds as string).split(",")
        : undefined;

    if (user.userType === UserRole.ADMIN) {
      // Admins can delete any exam
    } else if (user.userType === UserRole.TEACHER && exam.teacherId === user.id) {
      // Teachers can delete only their own exams
      // After deletion, notify the school admin
      await deleteExamService(examId, { deletePapers, paperIds });

      if (exam.schoolId) {
        const teacherName = exam.teacher?.name || "A teacher";
        createNotification({
          recipientType: "SCHOOL",
          recipientId: exam.schoolId,
          senderType: "TEACHER",
          senderId: user.id,
          type: "GENERAL",
          title: "Assessment Deleted by Teacher",
          message: `${teacherName} has deleted the assessment "${exam.title || 'Untitled'}". This action was performed by the teacher who created it.`,
        }).catch((err) => console.error("Failed to notify admin of exam deletion:", err));
      }

      return res.status(200).json({
        success: true,
        message: "Exam deleted successfully",
      });
    } else {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to delete this exam. Only the creator or an admin can delete it.",
      });
    }

    await deleteExamService(examId, { deletePapers, paperIds });
    return res.status(200).json({
      success: true,
      message: "Exam deleted successfully",
    });
  } catch (error: any) {
    return handleError(res, error, "exam.deleteExam");
  }
};

export const getSubjectPapers = async (req: Request, res: Response) => {
  try {
    const { unlinkedOnly, schoolId, sessionId, term, classId, departmentId, departmentIds, status, page, limit, subjectId, search } = req.query;

    const isPersonal = schoolId === req.user?.id;
    const filters: any = {
      unlinkedOnly: unlinkedOnly === 'true',
      schoolId: isPersonal ? undefined : (schoolId as string || req.user?.schoolId),
      isPersonal,
    };

    if (sessionId) filters.sessionId = sessionId as string;
    if (subjectId) filters.subjectId = subjectId as string;
    if (term) filters.term = term as any;
    if (classId) filters.classId = classId as string;
    if (departmentIds) {
      filters.departmentIds = Array.isArray(departmentIds) ? departmentIds : [departmentIds as string];
    } else if (departmentId) {
      filters.departmentIds = [departmentId as string];
    }
    if (status) filters.status = status as string;
    if (search) filters.search = search as string;
    if (page) filters.page = Number(page);
    if (limit) filters.limit = Number(limit);

    if (req.user?.userType === UserRole.TEACHER) {
      filters.teacherId = req.user.id;
      filters.teacherClassesOnly = 'true';
      filters.currentTeacherId = req.user.id;
    }

    console.log("LOG: [getSubjectPapers] Fetching with filters:", filters);
    const result = await getSubjectPapersService(filters);
    res.status(200).json({
      success: true,
      data: (result as any).data || result,
      pagination: (result as any).pagination
    });
  } catch (error: any) {
    return handleError(res, error, "exam.getSubjectPapers");
  }
};

export const linkSubjectPaperToExam = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;
    const { examId } = req.body;

    if (!examId) {
      return res.status(400).json({ message: "examId is required" });
    }

    const data = await linkSubjectPaperToExamService(paperId as string, examId as string);
    res.status(200).json({ success: true, data });
  } catch (error: any) {
    return handleError(res, error, "exam.linkSubjectPaperToExam");
  }
};

export const unlinkSubjectPaper = async (req: Request, res: Response) => {
  try {
    const { paperId } = req.params;
    const { examId } = req.body || req.query;
    console.log("LOG: [unlinkSubjectPaper] Unlinking paper:", paperId, "from exam:", examId);
    const data = await unlinkSubjectPaperService(paperId as string, examId as string);
    res.status(200).json({ success: true, data });
  } catch (error: any) {
    return handleError(res, error, "exam.unlinkSubjectPaper");
  }
};
