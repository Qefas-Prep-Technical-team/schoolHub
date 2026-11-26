import { useQuery } from "@tanstack/react-query";
import { schoolService, SchoolStats } from "../services/schoolService";
import { paymentService } from "../services/paymentService";

export const schoolQueryKeys = {
  all: ["school"] as const,
  stats: (schoolId: string) =>
    [...schoolQueryKeys.all, "stats", schoolId] as const,
  teachers: (schoolId: string) =>
    [...schoolQueryKeys.all, "teachers", schoolId] as const,
  performance: (schoolId: string) =>
    [...schoolQueryKeys.all, "performance", schoolId] as const,
  students: (schoolId: string, params?: Record<string, unknown>) =>
    [...schoolQueryKeys.all, "students", schoolId, params] as const,
  dashboardSummary: (schoolId: string) =>
    [...schoolQueryKeys.all, "dashboard-summary", schoolId] as const,
  billing: (schoolId: string, params?: Record<string, unknown>) =>
    [...schoolQueryKeys.all, "billing", schoolId, params] as const,
  userBilling: (userId: string, params?: Record<string, unknown>) =>
    ["user", "billing", userId, params] as const,
  subjects: (schoolId: string) =>
    [...schoolQueryKeys.all, "subjects", schoolId] as const,
  departments: (schoolId: string) =>
    [...schoolQueryKeys.all, "departments", schoolId] as const,
};

export const useSchoolStats = (schoolId: string) => {
  return useQuery({
    queryKey: schoolQueryKeys.stats(schoolId),
    queryFn: () => schoolService.getStats(schoolId),
    enabled: !!schoolId,
  });
};

export const useSchoolTeachers = (schoolId: string) => {
  return useQuery({
    queryKey: schoolQueryKeys.teachers(schoolId),
    queryFn: () => schoolService.getTeachers(schoolId),
    enabled: !!schoolId,
  });
};

export const useSchoolSubjects = (schoolId: string) => {
  return useQuery({
    queryKey: schoolQueryKeys.subjects(schoolId),
    queryFn: () => schoolService.getSubjects(schoolId),
    enabled: !!schoolId,
  });
};

export const useSchoolDepartments = (schoolId: string) => {
  return useQuery({
    queryKey: schoolQueryKeys.departments(schoolId),
    queryFn: () => schoolService.getDepartments(schoolId),
    enabled: !!schoolId,
  });
};

export const useSchoolPerformanceAnalysis = (
  schoolId: string,
  stats?: SchoolStats,
  options?: { enabled?: boolean }
) => {
  return useQuery({
    queryKey: [
      ...schoolQueryKeys.performance(schoolId),
      stats ? JSON.stringify(stats) : "no-stats",
    ],
    queryFn: async () => {
      const cacheKey = `ai_analysis_${schoolId}`;
      const cached = localStorage.getItem(cacheKey);

      // If we have stats and a cached result, check if the stats match the cached stats
      if (cached && stats) {
        try {
          const parsedCache = JSON.parse(cached);
          // Auto-bust the cache if it contains a locked/premium result —
          // this handles plan upgrades where stats haven't changed yet
          if (parsedCache.data?.isPremium === true) {
            // console.log("Cached analysis is premium-locked, busting cache for fresh fetch");
            localStorage.removeItem(cacheKey);
          } else if (JSON.stringify(parsedCache.stats) === JSON.stringify(stats)) {
            // console.log("Using cached AI analysis report");
            return parsedCache.data;
          }
        } catch (e) {
          console.error("Failed to parse cached analysis", e);
        }
      }

      // If no cache or stats changed, fetch new analysis
      const data = await schoolService.getPerformanceAnalysis(schoolId);

      // Store new analysis with current stats
      if (stats) {
        localStorage.setItem(cacheKey, JSON.stringify({ stats, data }));
      }

      return data;
    },
    enabled: !!schoolId && !!stats && (options?.enabled !== false),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60 * 24, // 24 hours
  });
};

export const useSchoolStudents = (
  schoolId: string,
  params?: Record<string, unknown>,
) => {
  return useQuery({
    queryKey: schoolQueryKeys.students(schoolId, params),
    queryFn: () => schoolService.getStudents(schoolId, params),
    enabled: !!schoolId,
  });
};

export const useSchoolProfile = (schoolId: string) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, "profile", schoolId],
    queryFn: () => schoolService.getProfile(schoolId),
    enabled: !!schoolId,
  });
};

import { useMutation, useQueryClient } from "@tanstack/react-query";

export const useUpdateSchoolProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schoolId,
      data,
    }: {
      schoolId: string;
      data: Record<string, unknown>;
    }) => schoolService.updateProfile(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({
        queryKey: [...schoolQueryKeys.all, "profile"],
      });
      queryClient.invalidateQueries({
        queryKey: schoolQueryKeys.stats(schoolId),
      });
    },
  });
};

export const useSchoolSettings = (schoolId: string) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, "settings", schoolId],
    queryFn: () => schoolService.getSettings(schoolId),
    enabled: !!schoolId && schoolId !== "default-tenant-id" && schoolId !== "personal",
    staleTime: 1000 * 60 * 10,
  });
};

export const useUpdateSchoolSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schoolId,
      data,
    }: {
      schoolId: string;
      data: Record<string, unknown>;
    }) => schoolService.updateSettings(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({
        queryKey: [...schoolQueryKeys.all, "settings", schoolId],
      });
    },
  });
};

export const useSchoolDashboardSummary = (schoolId: string) => {
  return useQuery({
    queryKey: schoolQueryKeys.dashboardSummary(schoolId),
    queryFn: () => schoolService.getDashboardSummary(schoolId),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5,
    // Poll staff/institutional summary every 5 minutes per AGENTS.md Section 2.2
    refetchInterval: 1000 * 60 * 5,
  });
};

export const useSchoolBilling = (
  schoolId: string,
  params?: { page?: number; limit?: number },
) => {
  return useQuery({
    queryKey: schoolQueryKeys.billing(schoolId, params),
    queryFn: () => schoolService.getBilling(schoolId, params),
    enabled: !!schoolId,
    staleTime: 0, // Always consider data stale
    gcTime: 0, // Zero caching - remove from memory immediately when unmounted
    refetchOnMount: "always", // Enforce real-time server fetch on every page visit
    refetchOnWindowFocus: true, // Re-fetch when user returns to tab/page after checkout
  });
};

export const useUserBilling = (
  userId: string,
  params?: { page?: number; limit?: number },
) => {
  return useQuery({
    queryKey: schoolQueryKeys.userBilling(userId, params),
    queryFn: () => paymentService.getBilling(params),
    enabled: !!userId,
    staleTime: 0,
    gcTime: 0, // Zero caching - remove from memory immediately when unmounted
    refetchOnMount: "always", // Enforce real-time server fetch on every page visit
    refetchOnWindowFocus: true,
  });
};

export const useSchoolLandingPage = (schoolId: string) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, "landing-page", schoolId],
    queryFn: () => schoolService.getLandingPage(schoolId),
    enabled: !!schoolId,
  });
};

export const useSchoolLandingPageBySubdomain = (subdomain: string) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, "landing-page-subdomain", subdomain],
    queryFn: () => schoolService.getLandingPageBySubdomain(subdomain),
    enabled: !!subdomain,
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};

export const useUpdateSchoolLandingPage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schoolId,
      data,
    }: {
      schoolId: string;
      data: Record<string, unknown>;
    }) => schoolService.updateLandingPage(schoolId, data),
    onSuccess: (_, { schoolId }) => {
      queryClient.invalidateQueries({
        queryKey: [...schoolQueryKeys.all, "landing-page", schoolId],
      });
      queryClient.invalidateQueries({
        queryKey: [...schoolQueryKeys.all, "landing-page-subdomain"],
      });
    },
  });
};

export const useSchoolTodayAttendance = (schoolId: string, date?: string) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, 'today-attendance', schoolId, date || 'today'],
    queryFn: () => schoolService.getTodayAttendance(schoolId, date),
    enabled: !!schoolId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

export const useSchoolAttendanceOverview = (
  schoolId: string,
  params?: { range?: "week" | "month" | "term"; subjectId?: string; classId?: string },
) => {
  return useQuery({
    queryKey: [
      ...schoolQueryKeys.all,
      "attendance-overview",
      schoolId,
      params?.range || "week",
      params?.subjectId || "overall",
      params?.classId || "all",
    ],
    queryFn: () => schoolService.getAttendanceOverview(schoolId, params),
    enabled: !!schoolId && schoolId !== "default-tenant-id" && schoolId !== "personal",
    staleTime: 1000 * 60 * 5, // 5 minutes per AGENTS.md Section 2.1
  });
};

export const useSubmitInquiry = () => {
  return useMutation({
    mutationFn: ({
      subdomain,
      data,
    }: {
      subdomain: string;
      data: Record<string, unknown>;
    }) => schoolService.submitInquiry(subdomain, data),
  });
};

export const useSchoolInquiries = (
  schoolId: string,
  params?: { page?: number; limit?: number },
) => {
  return useQuery({
    queryKey: [...schoolQueryKeys.all, "inquiries", schoolId, params],
    queryFn: () => schoolService.getInquiries(schoolId, params),
    enabled: !!schoolId,
  });
};
