import { apiClient } from "../client";

export interface PaginationMetadata {
  total: number;
  pages: number;
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMetadata;
}

export interface Exam {
  id: string;
  title: string;
  description?: string;
  scope: "SCHOOL" | "CLASS" | "DEPARTMENT";
  creationMode: "MANUAL" | "AI" | "OMR";
  mode: "SINGLE_SUBJECT" | "BILINGUAL" | "MULTI_SUBJECT";
  schoolId: string;
  sessionId?: string;
  term?: "FIRST" | "SECOND" | "THIRD";
  status: "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED";
  category: "EXAM" | "QUIZ";
  durationMinutes?: number;
  startDate?: string;
  endDate?: string;
  resultReleaseAt?: string;
  allowImmediateResult?: boolean;
  allowQuestionReview?: boolean;
  shuffleQuestions?: boolean;
  /** Exam Hall Mode: students need the room's one-time code to start (docs/EXAM_HALL_MODE.md). */
  requiresAccessCode?: boolean;
  deviceChangePolicy?: "BLOCK" | "AUTO_SUBMIT";
  classId?: string;
  class?: { id: string; name: string; section?: string };
  departments?: { department: { id: string; name: string } }[];
  teacherId?: string;
  createdAt: string;
  updatedAt: string;
  instructions?: string;
  // New fields added based on linting/updates
  totalMarks?: number;
  totalQuestions?: number;
  totalPapers?: number;
  subjectPapers?: (SubjectPaper & {
    subject?: { name: string };
    questions?: SubjectExamQuestion[];
  })[];
}

export interface QuestionAnswer {
  id: string;
  questionId: string;
  answer: string;
  isCorrect?: boolean;
}

export interface SubjectAttempt {
  id: string;
  subjectPaperId: string;
  subjectPaper: SubjectPaper;
  answers: QuestionAnswer[];
  score?: number;
  totalMarks?: number;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  studentId: string;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  status: "IN_PROGRESS" | "SUBMITTED" | "SCORED" | "EXPIRED";
  startedAt: string;
  expiresAt?: string;
  submittedAt?: string;
  remainingSeconds?: number;
  subjectAttempts: SubjectAttempt[];
  subjectExamAttempts?: SubjectAttempt[];
  answers?: QuestionAnswer[]; // Legacy flat structure support
}

export interface SubjectPaper {
  id: string;
  examId?: string; // Optional legacy field
  exams?: { examId: string; exam?: Exam }[];
  subjectId?: string;
  teacherId?: string;
  teacher?: { name: string };
  schoolId?: string;
  title: string;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  passMark?: number;
  readingContent?: string;
  images: string[];
  imageLabels: string[];
  status: "DRAFT" | "REVIEW" | "APPROVED" | "REJECTED" | "PUBLISHED";
  creationMode?: "MANUAL" | "AI" | "OMR";
  createdAt: string;
  subject?: { name: string; schoolId: string };
  questions?: SubjectExamQuestion[];
  _count?: { questions: number };
  examAttempts?: any[];
  grades?: any[];
}

export interface SubjectExamQuestion {
  id: string;
  subjectPaperId: string;
  type: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  question: string;
  images: string[];
  imageLabels: string[];
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer: string;
  explanation?: string;
  marks: number;
  order: number;
}

export interface CreateExamDTO {
  title: string;
  description?: string;
  scope: string;
  creationMode: string;
  category: string;
  mode: string;
  schoolId?: string;
  sessionId?: string;
  term?: string;
  teacherId?: string;
  startDate?: string;
  endDate?: string;
  resultReleaseAt?: string;
  allowImmediateResult?: boolean;
  allowQuestionReview?: boolean;
  shuffleQuestions?: boolean;
  classId?: string;
  departmentIds?: string[];
  durationMinutes?: number;
  subjectId?: string;
}

export interface CreatePaperDTO {
  subjectId?: string | null;
  teacherId?: string | null;
  schoolId?: string | null;
  title: string;
  instructions: string;
  durationMinutes: number;
  totalMarks?: number;
  passMark?: number;
  readingContent?: string;
  images?: string[];
  imageLabels?: string[];
  creationMode?: string;
  startDate?: string | null;
  endDate?: string | null;
  allowImmediateResult?: boolean;
  allowQuestionReview?: boolean;
  resultReleaseAt?: string | null;
  scope?: "SCHOOL" | "CLASS" | "DEPARTMENT";
  classId?: string | null;
  departmentIds?: string[];
  sessionId?: string | null;
  term?: string | null;
  examDescription?: string;
}

export const examService = {
  getExams: async (params?: {
    schoolId?: string;
    sessionId?: string;
    classId?: string;
    departmentIds?: string[];
    term?: string;
    teacherId?: string;
    category?: string;
    status?: string;
  }) => {
    const response = await apiClient.get<{ data: Exam[] }>("/exams", {
      params,
    });
    return response.data.data || [];
  },

  getExamsPaginated: async (params?: {
    schoolId?: string;
    sessionId?: string;
    classId?: string;
    departmentIds?: string[];
    term?: string;
    teacherId?: string;
    category?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const response = await apiClient.get<{ data: Exam[], pagination: PaginationMetadata }>("/exams", {
      params,
    });
    return { data: response.data.data || [], pagination: response.data.pagination };
  },

  getExamById: async (id: string) => {
    const response = await apiClient.get<{ data: Exam }>(`/exams/${id}`);
    return response.data.data;
  },

  createExam: async (data: CreateExamDTO) => {
    const response = await apiClient.post<{ data: Exam }>("/exams", data);
    return response.data.data;
  },

  getExamPapers: async (examId: string) => {
    const response = await apiClient.get<{ data: SubjectPaper[] }>(
      `/exams/${examId}/papers`,
    );
    return response.data.data || [];
  },

  getPaperById: async (examId: string, paperId: string) => {
    try {
      const url = (!examId || examId === "none") ? `/exams/papers/${paperId}` : `/exams/${examId}/papers/${paperId}`;
      const response = await apiClient.get<{ data: SubjectPaper }>(url);
      return response.data.data;
    } catch (error: any) {
      if (error.response?.status === 403) {
        return {
          id: paperId,
          title: "Restricted Paper",
          status: "FORBIDDEN",
          questions: [],
          _forbiddenMessage: error.response?.data?.message || "Not authorized to preview",
        } as unknown as SubjectPaper;
      }
      // If nested route failed with 404, attempt direct paper endpoint as fallback
      if (examId && examId !== "none" && error.response?.status === 404) {
        try {
          const directRes = await apiClient.get<{ data: SubjectPaper }>(`/exams/papers/${paperId}`);
          return directRes.data.data;
        } catch {
          // Ignore fallback error and throw original
        }
      }
      throw error;
    }
  },

  createSubjectPaper: async (
    examId: string | null | undefined,
    data: CreatePaperDTO,
  ) => {
    const url = examId ? `/exams/${examId}/papers` : "/exams/papers";
    const response = await apiClient.post<{ data: SubjectPaper }>(url, data);
    return response.data.data;
  },

  updateQuestion: async (
    questionId: string,
    data: Partial<SubjectExamQuestion>,
  ) => {
    const response = await apiClient.patch<{ data: SubjectExamQuestion }>(
      `/exams/questions/${questionId}`,
      data,
    );
    return response.data;
  },

  deleteQuestion: async (questionId: string) => {
    const response = await apiClient.delete(`/exams/questions/${questionId}`);
    return response.data;
  },

  validatePaper: async (examId: string, paperId: string) => {
    const url = (!examId || examId === "none") ? `/exams/papers/${paperId}/validate` : `/exams/${examId}/papers/${paperId}/validate`;
    const response = await apiClient.post(url);
    return response.data;
  },

  publishPaper: async (examId: string, paperId: string) => {
    const url = (!examId || examId === "none") ? `/exams/papers/${paperId}/publish` : `/exams/${examId}/papers/${paperId}/publish`;
    const response = await apiClient.post(url);
    return response.data;
  },

  validateExam: async (id: string) => {
    const response = await apiClient.post(`/exams/${id}/validate`);
    return response.data;
  },

  publishExam: async (id: string) => {
    const response = await apiClient.post(`/exams/${id}/publish`);
    return response.data;
  },

  unpublishExam: async (id: string) => {
    const response = await apiClient.post(`/exams/${id}/unpublish`);
    return response.data;
  },

  deleteExam: async (id: string, options?: { deletePapers?: boolean; paperIds?: string[] }) => {
    const response = await apiClient.delete(`/exams/${id}`, {
      data: options,
      params: options?.paperIds ? { paperIds: options.paperIds.join(','), deletePapers: options.deletePapers } : { deletePapers: options?.deletePapers },
    });
    return response.data;
  },

  unpublishPaper: async (examId: string, paperId: string) => {
    const url = (!examId || examId === "none") ? `/exams/papers/${paperId}/unpublish` : `/exams/${examId}/papers/${paperId}/unpublish`;
    const response = await apiClient.post(url);
    return response.data;
  },

  deletePaper: async (examId: string, paperId: string) => {
    const url = (!examId || examId === "none") ? `/exams/papers/${paperId}` : `/exams/${examId}/papers/${paperId}`;
    const response = await apiClient.delete(url);
    return response.data;
  },

  updateSubjectPaper: async (
    paperId: string,
    data: Partial<CreatePaperDTO>,
  ) => {
    const response = await apiClient.patch<{ data: SubjectPaper }>(
      `/exams/papers/${paperId}`,
      data,
    );
    return response.data.data;
  },

  updateExam: async (id: string, data: Partial<CreateExamDTO>) => {
    const response = await apiClient.patch<{ data: Exam }>(
      `/exams/${id}`,
      data,
    );
    return response.data.data;
  },

  // Student Attempt Endpoints
  getExamAttempt: async (examId: string) => {
    const response = await apiClient.get<{ data: ExamAttempt }>(
      `/exams/${examId}/attempt`,
    );
    return response.data.data;
  },

  getExamAttempts: async (examId: string) => {
    const response = await apiClient.get<{ data: ExamAttempt[] }>(
      `/exams/${examId}/attempts`,
    );
    return response.data.data || [];
  },

  startExamAttempt: async (examId: string, options?: { deviceId?: string }) => {
    const response = await apiClient.post(`/exams/${examId}/start`, options);
    return response.data.data;
  },

  saveAnswer: async (
    examId: string,
    data: { subjectPaperId: string; questionId: string; answer: string },
  ) => {
    const response = await apiClient.post(`/exams/${examId}/answers`, data);
    return response.data;
  },

  submitAttempt: async (
    examId: string,
    options?: {
      answers?: Array<{ subjectPaperId: string; questionId: string; answer: string }>;
    },
  ) => {
    const response = await apiClient.post(`/exams/${examId}/submit`, options || {});
    return response.data.data;
  },

  submitSubjectPaperAttempt: async (examId: string, paperId: string) => {
    const response = await apiClient.post(`/exams/${examId}/papers/${paperId}/submit`);
    return response.data.data;
  },

  deleteExamAttempt: async (examId: string, studentId: string) => {
    const response = await apiClient.delete(
      `/exams/${examId}/attempts/${studentId}`,
    );
    return response.data;
  },

  getExamResult: async (examId: string, studentId?: string) => {
    const url = studentId
      ? `/exams/${examId}/result?studentId=${studentId}`
      : `/exams/${examId}/result`;
    const response = await apiClient.get(url);
    return response.data.data;
  },

  getExamReview: async (examId: string, studentId?: string) => {
    const url = studentId
      ? `/exams/${examId}/review?studentId=${studentId}`
      : `/exams/${examId}/review`;
    const response = await apiClient.get(url);
    return response.data.data;
  },

  getSubjectPapers: async (params?: { unlinkedOnly?: boolean; subjectId?: string;[key: string]: any }) => {
    const response = await apiClient.get<{ data: SubjectPaper[] }>(
      "/exams/papers/all",
      { params },
    );
    return response.data.data || [];
  },

  getSubjectPapersPaginated: async (
    params?: {
      unlinkedOnly?: boolean;
      schoolId?: string;
      sessionId?: string;
      term?: string;
      classId?: string;
      departmentIds?: string[];
      status?: string;
      page?: number;
      limit?: number;
    },
  ) => {
    const response = await apiClient.get<{ data: SubjectPaper[], pagination: PaginationMetadata }>(
      "/exams/papers/all",
      { params },
    );
    return { data: response.data.data || [], pagination: response.data.pagination };
  },

  linkSubjectPaperToExam: async (paperId: string, examId: string) => {
    const response = await apiClient.patch(`/exams/papers/${paperId}/link`, {
      examId,
    });
    return response.data;
  },
  unlinkSubjectPaper: async (paperId: string, examId?: string) => {
    const response = await apiClient.patch(`/exams/papers/${paperId}/unlink`, {
      examId,
    });
    return response.data;
  },

  getMyExamAttempts: async (params?: { page?: number; limit?: number }) => {
    const response = await apiClient.get("/exams/my/attempts", { params });
    return response.data;
  },

  getMyStats: async () => {
    const response = await apiClient.get("/exams/my/stats");
    return response.data.data;
  },

  cleanupPassageWithAi: async (rawText: string, subjectName?: string): Promise<string> => {
    const response = await apiClient.post<{ success: boolean; data: { cleanedText: string } }>(
      "/exams/ai/cleanup-passage",
      { rawText, subjectName }
    );
    return response.data.data.cleanedText;
  },
};
