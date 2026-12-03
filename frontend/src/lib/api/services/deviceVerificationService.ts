import { apiClient } from "../client";

export type DeviceVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "DENIED"
  | "EXPIRED"
  | "CANCELLED";

export interface StudentDevicePreferenceResponse {
  success: boolean;
  message: string;
  data?: {
    allowSchoolDeviceVerification: boolean;
    schoolId: string | null;
    schoolName: string | null;
    cancelledPendingCount?: number;
  };
}

export interface SchoolVerificationRequestData {
  requestId: string;
  verificationCode: string;
  status: DeviceVerificationStatus;
  schoolId: string;
  schoolName: string;
  deviceModel: string;
  osVersion: string;
  expiresAt: string;
  createdAt: string;
}

export interface SchoolVerificationStatusData {
  requestId: string;
  verificationCode: string;
  status: DeviceVerificationStatus;
  schoolName: string;
  expiresAt: string;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  denialReason?: string | null;
  consumed: boolean;
}

export interface CompleteSchoolVerificationResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      id: string;
      name: string;
      email: string;
      role: string | null;
      studentCode?: string;
      profileImage?: string;
      require2FA?: boolean;
      hasPassword?: boolean;
      authProvider?: string;
      allowSchoolDeviceVerification?: boolean;
      plan?: string;
      tenantId?: string;
    };
    token: string;
    accessToken: string;
    refreshToken: string;
    userRole: string;
  };
}

export interface AdminDeviceVerificationItem {
  id: string;
  verificationCode: string;
  status: DeviceVerificationStatus;
  authContext: "DEVICE" | "TWO_FACTOR" | string;
  requestDate: string;
  deviceType: string;
  deviceModel: string;
  osVersion: string;
  ipAddress: string;
  location?: string | null;
  expiresAt: string;
  approvedUntil?: string | null;
  reviewedByAdminId?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  denialReason?: string | null;
  batchId?: string | null;
  consumedAt?: string | null;
  createdAt: string;
  student: {
    id: string;
    name: string;
    email: string;
    studentCode: string;
    profileImage?: string | null;
    className?: string | null;
  };
}

export interface AdminDeviceVerificationsListData {
  schoolId: string;
  schoolName: string;
  items: AdminDeviceVerificationItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: {
    activePendingCount: number;
    pendingOnSelectedDate: number;
    expiredOnSelectedDate: number;
    approvedTodayCount: number;
    deniedTodayCount: number;
    totalHistoryCount: number;
    selectedDate: string;
  };
}

export interface AdminListDeviceVerificationsParams {
  view?: "active" | "history" | "all";
  date?: string;
  status?: "ALL" | DeviceVerificationStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export type ExamDayStatus = "SCHEDULED" | "ACTIVE" | "ENDED" | "CANCELLED";
export type ExamDayTargetScope = "ALL_CLASS_STUDENTS" | "SELECTED_STUDENTS";

export interface ActiveExamDayLoginInfo {
  id: string;
  title: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  schoolName: string;
  className?: string | null;
}

export interface StudentExamDayStatusData {
  active: boolean;
  examDay: ActiveExamDayLoginInfo | null;
}

export interface ExamDaySetupStudentOption {
  id: string;
  name: string;
  email: string;
  studentCode: string;
}

export interface ExamDaySetupClassOption {
  id: string;
  name: string;
  section?: string | null;
  displayName: string;
  level?: string | null;
  studentCount: number;
  students: ExamDaySetupStudentOption[];
}

export interface ExamDaySetupOptionsData {
  schoolId: string;
  schoolName: string;
  classes: ExamDaySetupClassOption[];
}

export interface ExamDaySessionItem {
  id: string;
  title: string;
  notes?: string | null;
  examDate: string;
  startsAt: string;
  endsAt: string;
  targetScope: ExamDayTargetScope;
  isEnabled: boolean;
  status: ExamDayStatus;
  isLiveNow: boolean;
  createdByName: string;
  endedEarlyAt?: string | null;
  endedByName?: string | null;
  createdAt: string;
  classes: { id: string; name: string; studentCount: number }[];
  coveredStudentsCount: number;
  accessLogCount: number;
}

export interface ExamDayLiveBannerItem {
  id: string;
  title: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  classNames: string[];
  coveredCount: number;
  accessLogCount: number;
}

export interface ExamDayListData {
  schoolId: string;
  schoolName: string;
  stats: {
    activeNowCount: number;
    scheduledCount: number;
    todayAccessLogsCount: number;
  };
  activeLiveSessions: ExamDayLiveBannerItem[];
  items: ExamDaySessionItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ExamDayAccessLogItem {
  id: string;
  student: ExamDaySetupStudentOption;
  className?: string | null;
  deviceType: string;
  deviceModel: string;
  osVersion: string;
  ipAddress: string;
  bypassedDeviceCheck: boolean;
  bypassed2FA: boolean;
  loggedInAt: string;
}

export interface ExamDayDetailData {
  session: Omit<ExamDaySessionItem, "coveredStudentsCount" | "accessLogCount"> & {
    selectedStudents: ExamDaySetupStudentOption[];
  };
  logs: ExamDayAccessLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ListExamDaysParams {
  view?: "active" | "upcoming" | "history" | "all";
  date?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateExamDayInput {
  title: string;
  notes?: string;
  examDate: string;
  startsAt: string;
  endsAt: string;
  classIds: string[];
  targetScope: ExamDayTargetScope;
  studentIds?: string[];
  confirmedWarning: true;
}

export const deviceVerificationService = {
  async updateStudentPreference(
    allowSchoolDeviceVerification: boolean
  ): Promise<StudentDevicePreferenceResponse> {
    const { data } = await apiClient.patch<StudentDevicePreferenceResponse>(
      "/device-verification/student/preference",
      { allowSchoolDeviceVerification }
    );
    return data;
  },

  async requestSchoolVerification(
    preAuthToken: string,
    authContext: "DEVICE" | "TWO_FACTOR" = "DEVICE"
  ): Promise<{ success: boolean; message: string; data: SchoolVerificationRequestData }> {
    const { data } = await apiClient.post<{
      success: boolean;
      message: string;
      data: SchoolVerificationRequestData;
    }>("/device-verification/school/request", {
      preAuthToken,
      authContext,
    });
    return data;
  },

  async getSchoolVerificationStatus(
    requestId: string,
    preAuthToken: string
  ): Promise<{ success: boolean; data: SchoolVerificationStatusData }> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: SchoolVerificationStatusData;
    }>(`/device-verification/school/status/${requestId}`, {
      headers: {
        "x-pre-auth-token": preAuthToken,
      },
    });
    return data;
  },

  async completeSchoolVerification(
    requestId: string,
    preAuthToken: string
  ): Promise<CompleteSchoolVerificationResponse> {
    const { data } = await apiClient.post<CompleteSchoolVerificationResponse>(
      "/device-verification/school/complete",
      { requestId, preAuthToken }
    );
    return data;
  },

  async cancelSchoolVerification(
    requestId: string,
    preAuthToken: string
  ): Promise<{ success: boolean; message: string }> {
    const { data } = await apiClient.post<{ success: boolean; message: string }>(
      `/device-verification/school/cancel/${requestId}`,
      { preAuthToken }
    );
    return data;
  },

  async getAdminRequests(
    params: AdminListDeviceVerificationsParams = {}
  ): Promise<AdminDeviceVerificationsListData> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: AdminDeviceVerificationsListData;
    }>("/device-verification/admin/requests", { params });
    return data.data;
  },

  async approveSingle(requestId: string): Promise<{ success: boolean; message: string }> {
    const { data } = await apiClient.post<{ success: boolean; message: string }>(
      `/device-verification/admin/requests/${requestId}/approve`
    );
    return data;
  },

  async denySingle(
    requestId: string,
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    const { data } = await apiClient.post<{ success: boolean; message: string }>(
      `/device-verification/admin/requests/${requestId}/deny`,
      { reason }
    );
    return data;
  },

  async batchApprove(requestIds: string[]): Promise<{
    success: boolean;
    message: string;
    data?: { batchId: string; approvedCount: number; skippedCount: number };
  }> {
    const { data } = await apiClient.post<{
      success: boolean;
      message: string;
      data?: { batchId: string; approvedCount: number; skippedCount: number };
    }>("/device-verification/admin/requests/batch-approve", {
      requestIds,
      confirmedWarning: true,
    });
    return data;
  },

  async approveByDate(
    date: string,
    includeExpiredSameDay: boolean
  ): Promise<{
    success: boolean;
    message: string;
    data?: { batchId: string; date: string; approvedCount: number };
  }> {
    const { data } = await apiClient.post<{
      success: boolean;
      message: string;
      data?: { batchId: string; date: string; approvedCount: number };
    }>("/device-verification/admin/requests/approve-by-date", {
      date,
      includeExpiredSameDay,
      confirmedWarning: true,
    });
    return data;
  },

  async getExamDaySetupOptions(): Promise<ExamDaySetupOptionsData> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: ExamDaySetupOptionsData;
    }>("/device-verification/admin/exam-days/options");
    return data.data;
  },

  async listExamDays(params: ListExamDaysParams = {}): Promise<ExamDayListData> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: ExamDayListData;
    }>("/device-verification/admin/exam-days", { params });
    return data.data;
  },

  async createExamDay(payload: CreateExamDayInput): Promise<{
    success: boolean;
    message: string;
    data?: ExamDaySessionItem;
  }> {
    const { data } = await apiClient.post<{
      success: boolean;
      message: string;
      data?: ExamDaySessionItem;
    }>("/device-verification/admin/exam-days", payload);
    return data;
  },

  async getExamDayDetail(
    examDayId: string,
    page = 1,
    limit = 30
  ): Promise<ExamDayDetailData> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: ExamDayDetailData;
    }>(`/device-verification/admin/exam-days/${examDayId}`, {
      params: { page, limit },
    });
    return data.data;
  },

  async toggleExamDay(
    examDayId: string,
    isEnabled: boolean
  ): Promise<{ success: boolean; message: string }> {
    const { data } = await apiClient.patch<{ success: boolean; message: string }>(
      `/device-verification/admin/exam-days/${examDayId}/toggle`,
      { isEnabled }
    );
    return data;
  },

  async endExamDayEarly(
    examDayId: string
  ): Promise<{ success: boolean; message: string }> {
    const { data } = await apiClient.post<{ success: boolean; message: string }>(
      `/device-verification/admin/exam-days/${examDayId}/end`
    );
    return data;
  },

  async getStudentExamDayStatus(): Promise<StudentExamDayStatusData> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: StudentExamDayStatusData;
    }>("/device-verification/student/exam-day-status");
    return data.data;
  },
};

