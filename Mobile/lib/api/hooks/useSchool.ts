import { useQuery } from '@tanstack/react-query';
import { schoolService } from '../services/schoolService';
import { useAuthUser } from './useAuth';

const AI_INSIGHTS_FEATURE_KEY = process.env.EXPO_PUBLIC_FEATURE_KEY_AI_INSIGHTS || 'aiInsights';

/**
 * The admin's school id — same precedence as the web dashboard
 * (schools[0].schoolId → schoolId → tenantId). The backend accepts either a school id or tenant id.
 */
export const useActiveSchoolId = (): string => {
  const { data: user } = useAuthUser();
  return (
    user?.schools?.[0]?.schoolId ||
    user?.activeSchoolId ||
    user?.primarySchoolId ||
    (user as any)?.schoolId ||
    user?.tenantId ||
    ''
  );
};

export const useMySchoolStats = () => {
  return useQuery({
    queryKey: ['mySchoolStats'],
    queryFn: async () => {
      return await schoolService.getMyStats();
    },
    retry: 1,
  });
};

export const useSessions = (schoolId?: string) => {
  return useQuery({
    queryKey: ['sessions', schoolId],
    queryFn: () => schoolService.getSessions(schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
};

/** Whether the school's plan includes AI insights (web: useFeatureAccess). */
export const useAiInsightsAccess = () => {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: ['feature-access', AI_INSIGHTS_FEATURE_KEY, schoolId],
    queryFn: () => schoolService.checkFeatureAccess(AI_INSIGHTS_FEATURE_KEY, schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5,
  });
};

/**
 * AI performance analysis for the admin's school. Only requested when the plan includes
 * AI insights — the endpoint is behind requireFeatureAccess and would 403 otherwise.
 */
export const useMyPerformanceAnalysis = () => {
  const schoolId = useActiveSchoolId();
  const { data: hasAccess } = useAiInsightsAccess();
  return useQuery({
    queryKey: ['schoolPerformanceAnalysis', schoolId],
    queryFn: () => schoolService.getPerformanceAnalysis(schoolId),
    enabled: !!schoolId && hasAccess === true,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
};

export const useMyDashboardSummary = () => {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: ['myDashboardSummary', schoolId],
    queryFn: () => schoolService.getDashboardSummary(schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5,      // 5 minutes — staff data is not real-time
    refetchInterval: 1000 * 60 * 5, // refetch every 5 min, not every 30s
  });
};

export const useMyTodayAttendance = (date?: string) => {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: ['myTodayAttendance', schoolId, date || 'today'],
    queryFn: () => schoolService.getTodayAttendance(schoolId, date),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5,
  });
};

export type AttendanceDay = {
  day: string; // "Mon"
  fullDate: string; // "2026-11-23"
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  rate: number;
};

/** This week's attendance, one bucket per weekday (web: useSchoolAttendanceOverview). */
export const useWeeklyAttendance = () => {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: ['attendanceOverview', schoolId, 'week'],
    queryFn: () => schoolService.getAttendanceOverview(schoolId, { range: 'week' }),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5,
    select: (data: any): { days: AttendanceDay[]; rate: number; totalRecords: number } => ({
      days: (Array.isArray(data?.chartData) ? data.chartData : []).map((d: any) => ({
        day: String(d?.day ?? ''),
        fullDate: String(d?.fullDate ?? ''),
        present: Number(d?.present) || 0,
        absent: Number(d?.absent) || 0,
        late: Number(d?.late) || 0,
        excused: Number(d?.excused) || 0,
        total: Number(d?.total) || 0,
        rate: Number.isFinite(Number(d?.rate)) ? Number(d.rate) : 0,
      })),
      rate: Number(data?.summary?.attendanceRate) || 0,
      totalRecords: Number(data?.summary?.totalRecords) || 0,
    }),
  });
};

export const useSchoolProfile =(schoolId: string) => {
  return useQuery({
    queryKey: ['schoolProfile', schoolId],
    queryFn: () => schoolService.getSchoolProfile(schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
};

export const useSchoolSettings = (schoolId: string) => {
  return useQuery({
    queryKey: ['schoolSettings', schoolId],
    queryFn: () => schoolService.getSchoolSettings(schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
};
