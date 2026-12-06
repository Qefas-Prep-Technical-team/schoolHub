import axios, { AxiosError } from "axios";
import Cookies from "js-cookie";
import { apiClient } from "@/lib/api/client";
import { getDeviceSecret, getExamSessionToken } from "./hallSession";

/**
 * Exam Hall Mode API (docs/EXAM_HALL_MODE.md, Section 7).
 *
 * Student calls use their own axios instance: they carry the exam session and device headers,
 * and never go through the dashboard client's token refresh / logout logic, so an account or
 * refresh-token problem cannot interrupt a student mid-exam. Invigilator calls use apiClient.
 */

const hallClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api",
  timeout: 30000,
});

hallClient.interceptors.request.use((config) => {
  const session = getExamSessionToken();
  const device = getDeviceSecret();
  if (session) config.headers["x-exam-session"] = session;
  if (device) config.headers["x-exam-device"] = device;
  // Optional normal login: lets the server check the student code belongs to this account.
  if (typeof window !== "undefined") {
    const token = Cookies.get("token") || localStorage.getItem("qefas_access_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface HallErrorBody {
  success: false;
  code?: string;
  message?: string;
  retryAfterSeconds?: number;
  attemptsLeft?: number;
  requestId?: string;
  deviceSecret?: string;
  startsAt?: string;
}

export const hallErrorOf = (error: unknown): { status?: number; body: HallErrorBody; offline: boolean } => {
  const err = error as AxiosError<HallErrorBody>;
  return {
    status: err?.response?.status,
    body: err?.response?.data || { success: false },
    offline: !err?.response,
  };
};

export interface LiveExamSummary {
  id: string;
  title: string;
  category: string;
  className: string | null;
  durationMinutes: number | null;
  startsAt: string | null;
  endsAt: string | null;
  isLive: boolean;
  attemptStatus: string | null;
  alreadyTaken: boolean;
  papers: { id: string; title: string; durationMinutes: number | null; questionCount: number }[];
}

export interface IdentifyResult {
  firstName: string;
  photoUrl: string | null;
  liveExams: LiveExamSummary[];
}

export interface HallSession {
  examId: string;
  attemptId: string;
  expiresAt: string | null;
  serverNow: string;
  resumed: boolean;
  examSession: string;
  sessionExpiresAt: string;
  deviceSecret?: string;
}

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
  exam: {
    id: string;
    title: string;
    category: string;
    className: string | null;
    durationMinutes: number | null;
    startDate: string | null;
    endDate: string | null;
    deviceChangePolicy: "BLOCK" | "AUTO_SUBMIT";
  };
  papers: HallPaper[];
}

export interface HallAttemptState {
  attemptId: string;
  examId: string;
  studentId: string;
  status: "IN_PROGRESS" | "SUBMITTED" | "SCORED" | "EXPIRED";
  startedAt: string;
  expiresAt: string | null;
  serverNow: string;
  remainingSeconds: number | null;
  subjectAttempts: {
    id: string;
    subjectPaperId: string;
    submittedAt: string | null;
    answers: { questionId: string; answer: string }[];
  }[];
}

export interface HallAnswerItem {
  subjectPaperId: string;
  questionId: string;
  answer: string;
  clientSavedAt?: string;
}

const data = <T>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

export const hallApi = {
  identify: (studentCode: string) => data<IdentifyResult>(hallClient.post("/exam-hall/identify", { studentCode })),
  enter: (examId: string, body: { studentCode: string; accessCode: string }) =>
    data<HallSession>(hallClient.post(`/exam-hall/${examId}/enter`, body)),
  resume: () => data<HallSession>(hallClient.get("/exam-hall/session")),
  deviceChangeStatus: (examId: string, requestId: string) =>
    data<{ status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "SUBMITTED" } & Partial<HallSession>>(
      hallClient.get(`/exam-hall/${examId}/device-change/${requestId}`),
    ),
  paperSet: (examId: string) => data<HallPaperSet>(hallClient.get(`/exam-hall/exams/${examId}/paper-set`)),
  attempt: (examId: string) => data<HallAttemptState>(hallClient.get(`/exam-hall/exams/${examId}/attempt`)),
  saveBatch: (examId: string, answers: HallAnswerItem[]) =>
    data<{ saved: number; rejected: number; serverNow: string; expiresAt: string | null }>(
      hallClient.post(`/exam-hall/exams/${examId}/answers/batch`, { answers }),
    ),
  submitPaper: (examId: string, paperId: string) =>
    data<{ alreadySubmitted: boolean }>(hallClient.post(`/exam-hall/exams/${examId}/papers/${paperId}/submit`)),
  submit: (examId: string, answers: HallAnswerItem[]) =>
    data<{ examId: string; attemptId: string; status: string; alreadySubmitted: boolean }>(
      hallClient.post(`/exam-hall/exams/${examId}/submit`, { answers }, { timeout: 60000 }),
    ),
};

/** Base URL + headers for keepalive fetches on page hide (axios cannot use keepalive). */
export const hallFetchConfig = () => ({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
    ...(getExamSessionToken() ? { "x-exam-session": getExamSessionToken()! } : {}),
    ...(getDeviceSecret() ? { "x-exam-device": getDeviceSecret()! } : {}),
  } as Record<string, string>,
});

// ─── Logged-in student / invigilator (normal login) ──────────────────────────

export interface LiveForMe {
  lock: { examId: string; until: string } | null;
  liveExams: { id: string; title: string; className: string | null; endsAt: string | null; inProgress: boolean }[];
}

export interface HallCodeBoard {
  exam: HallExamOverview;
  current: { code: string; validFrom: string; validUntil: string };
  next: { code: string; validFrom: string; validUntil: string };
  serverNow: string;
}

export interface HallExamOverview {
  id: string;
  title: string;
  className: string | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  durationMinutes: number | null;
  requiresAccessCode: boolean;
  deviceChangePolicy: "BLOCK" | "AUTO_SUBMIT";
  paperCount: number;
}

export interface RosterStudent {
  id: string;
  name: string;
  studentCode: string;
  profileImage: string | null;
}

export interface RosterAttempt {
  id: string;
  studentId: string;
  studentName: string | null;
  studentCode: string | null;
  status: string;
  entryMode: string;
  startedAt: string;
  submittedAt: string | null;
  expiresAt: string | null;
  lastActivityAt: string | null;
  deviceLabel: string | null;
  deviceBound: boolean;
  updatedAt: string;
}

export interface RosterRequest {
  id: string;
  attemptId: string;
  studentId: string;
  status: string;
  deviceLabel: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface RosterEvent {
  id: string;
  type: string;
  studentId: string | null;
  attemptId: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
}

export interface RosterResponse {
  serverNow: string;
  incremental: boolean;
  exam: HallExamOverview;
  students: RosterStudent[] | null;
  attempts: RosterAttempt[];
  requests: RosterRequest[];
  events: RosterEvent[];
}

const authed = <T>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

export const hallAdminApi = {
  liveForMe: () => authed<LiveForMe>(apiClient.get("/exam-hall/live-for-me")),
  updateSettings: (examId: string, body: { requiresAccessCode?: boolean; deviceChangePolicy?: "BLOCK" | "AUTO_SUBMIT" }) =>
    authed<HallExamOverview>(apiClient.patch(`/exam-hall/admin/${examId}/settings`, body)),
  code: (examId: string) => authed<HallCodeBoard>(apiClient.get(`/exam-hall/admin/${examId}/code`)),
  resetCode: (examId: string) => authed<HallCodeBoard>(apiClient.post(`/exam-hall/admin/${examId}/code/reset`)),
  roster: (examId: string, since?: string) =>
    authed<RosterResponse>(apiClient.get(`/exam-hall/admin/${examId}/roster`, { params: since ? { since } : {} })),
  approve: (examId: string, requestId: string) =>
    authed(apiClient.post(`/exam-hall/admin/${examId}/device-requests/${requestId}/approve`)),
  reject: (examId: string, requestId: string) =>
    authed(apiClient.post(`/exam-hall/admin/${examId}/device-requests/${requestId}/reject`)),
  forceSubmit: (examId: string, attemptId: string) =>
    authed(apiClient.post(`/exam-hall/admin/${examId}/attempts/${attemptId}/submit`)),
  extend: (examId: string, attemptId: string, minutes: number) =>
    authed(apiClient.post(`/exam-hall/admin/${examId}/attempts/${attemptId}/extend`, { minutes })),
  extendAll: (examId: string, minutes: number) =>
    authed<{ extended: number; minutes: number }>(apiClient.post(`/exam-hall/admin/${examId}/extend-all`, { minutes })),
};
