import { apiClient } from "../client";

export interface SchoolStats {
  students: number;
  teachers: number;
  classes: number;
  exams: number;
  subjects: number;
}

/**
 * School endpoints — kept in line with the web dashboard (frontend/src/lib/api/services/schoolService.ts).
 *
 * Note: the backend only has ONE "/schools/my/..." route (`/my/stats`). Everything else is
 * `/schools/:schoolId/...`; calling e.g. `/schools/my/today-attendance` matches `:schoolId = "my"`
 * and the backend answers 403 Access denied.
 */
export const schoolService = {
  getMyStats: async (): Promise<SchoolStats> => {
    const response = await apiClient.get(`/schools/my/stats`);
    return response.data.data;
  },
  getPerformanceAnalysis: async (schoolId?: string): Promise<any> => {
    if (!schoolId) return null;
    const response = await apiClient.get(`/schools/${schoolId}/performance-analysis`);
    return response.data.data ?? null;
  },
  getSessions: async (schoolId?: string): Promise<any[]> => {
    if (!schoolId) return [];
    const response = await apiClient.get(`/sessions?schoolId=${schoolId}`);
    const result = response.data?.data || response.data;
    return Array.isArray(result) ? result : [];
  },
  getSchoolProfile: async (schoolId: string): Promise<any> => {
    const response = await apiClient.get(`/schools/${schoolId}/profile`);
    return response.data.data;
  },
  getSchoolSettings: async (schoolId: string): Promise<any> => {
    const response = await apiClient.get(`/schools/${schoolId}/settings`);
    return response.data.data;
  },
  getDashboardSummary: async (schoolId: string): Promise<any> => {
    const response = await apiClient.get(`/schools/${schoolId}/dashboard-summary`);
    return response.data.data ?? null;
  },
  getTodayAttendance: async (schoolId: string, date?: string): Promise<any[]> => {
    const params = date ? { date } : undefined;
    const response = await apiClient.get(`/schools/${schoolId}/today-attendance`, { params });
    return response.data.data ?? [];
  },
  /** Same endpoint as the web attendance overview card. range=week → one bucket per weekday. */
  getAttendanceOverview: async (
    schoolId: string,
    params?: { range?: 'week' | 'month' | 'term'; subjectId?: string; classId?: string },
  ): Promise<any> => {
    const response = await apiClient.get(`/schools/${schoolId}/attendance-overview`, { params });
    return response.data.data ?? null;
  },
  /** Same check the web runs before requesting AI performance analysis. */
  checkFeatureAccess: async (featureKey: string, schoolId?: string): Promise<boolean> => {
    try {
      const query = schoolId ? `?schoolId=${schoolId}` : "";
      const { data } = await apiClient.get(`/subscription/check-feature/${featureKey}${query}`);
      return Boolean(data?.hasAccess ?? data?.data?.hasAccess ?? false);
    } catch {
      return false;
    }
  },
};
