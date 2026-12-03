import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "react-toastify";
import {
  deviceVerificationService,
  AdminListDeviceVerificationsParams,
  ListExamDaysParams,
  CreateExamDayInput,
} from "../services/deviceVerificationService";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";

export const deviceVerificationKeys = {
  all: ["admin-device-verifications"] as const,
  list: (params: AdminListDeviceVerificationsParams) =>
    ["admin-device-verifications", params] as const,
  pendingBadge: () => ["admin-device-verifications", "pending-badge"] as const,
  examDaysAll: ["admin-exam-days"] as const,
  examDaysList: (params: ListExamDaysParams) => ["admin-exam-days", "list", params] as const,
  examDayOptions: () => ["admin-exam-days", "options"] as const,
  examDayDetail: (examDayId: string, page: number) =>
    ["admin-exam-days", "detail", examDayId, page] as const,
  studentExamDayStatus: () => ["student-exam-day-status"] as const,
};

export function useUpdateSchoolDeviceAccess() {
  const queryClient = useQueryClient();
  const { updateUser } = useAuthStore();

  return useMutation({
    mutationFn: (allow: boolean) =>
      deviceVerificationService.updateStudentPreference(allow),
    onSuccess: (res, allow) => {
      updateUser({ allowSchoolDeviceVerification: allow });
      queryClient.invalidateQueries({ queryKey: ["student", "profile"] });
      queryClient.invalidateQueries({ queryKey: ["auth-password-status"] });
      toast.success(
        res.message ||
        (allow
          ? "School-assisted device verification enabled."
          : "School-assisted device verification disabled.")
      );
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(
        err.response?.data?.message ||
        "Failed to update school device access setting."
      );
    },
  });
}

export function useAdminDeviceVerifications(
  params: AdminListDeviceVerificationsParams,
  enabled = true
) {
  return useQuery({
    queryKey: deviceVerificationKeys.list(params),
    queryFn: () => deviceVerificationService.getAdminRequests(params),
    staleTime: 1000 * 30,
    retry: 1,
    enabled,
  });
}

export function useAdminPendingDeviceVerificationCount(enabled = true) {
  return useQuery({
    queryKey: deviceVerificationKeys.pendingBadge(),
    queryFn: async () => {
      const data = await deviceVerificationService.getAdminRequests({
        view: "active",
        page: 1,
        limit: 1,
      });
      return data.summary.activePendingCount;
    },
    staleTime: 1000 * 60 * 2,
    // Poll every 2 minutes as backup for real-time Socket.IO sidebar badge updates
    refetchInterval: 1000 * 60 * 2,
    retry: 1,
    enabled,
  });
}

export function useApproveDeviceVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      deviceVerificationService.approveSingle(requestId),
    onSuccess: (res) => {
      toast.success(res.message || "Student device approved.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(err.response?.data?.message || "Failed to approve request.");
    },
  });
}

export function useDenyDeviceVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason?: string }) =>
      deviceVerificationService.denySingle(requestId, reason),
    onSuccess: (res) => {
      toast.info(res.message || "Student device request denied.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(err.response?.data?.message || "Failed to deny request.");
    },
  });
}

export function useBatchApproveDeviceVerifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestIds: string[]) =>
      deviceVerificationService.batchApprove(requestIds),
    onSuccess: (res) => {
      toast.success(res.message || "Selected student requests approved.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(
        err.response?.data?.message || "Failed to batch approve requests."
      );
    },
  });
}

export function useApproveDeviceVerificationsByDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      date,
      includeExpiredSameDay,
    }: {
      date: string;
      includeExpiredSameDay: boolean;
    }) => deviceVerificationService.approveByDate(date, includeExpiredSameDay),
    onSuccess: (res) => {
      toast.success(res.message || "Requests for selected date approved.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(
        err.response?.data?.message ||
        "Failed to approve requests for the selected date."
      );
    },
  });
}

export function useExamDaySetupOptions(enabled = true) {
  return useQuery({
    queryKey: deviceVerificationKeys.examDayOptions(),
    queryFn: () => deviceVerificationService.getExamDaySetupOptions(),
    staleTime: 1000 * 60 * 5,
    retry: 1,
    enabled,
  });
}

export function useAdminExamDays(params: ListExamDaysParams, enabled = true) {
  return useQuery({
    queryKey: deviceVerificationKeys.examDaysList(params),
    queryFn: () => deviceVerificationService.listExamDays(params),
    staleTime: 1000 * 60 * 2,
    retry: 1,
    enabled,
  });
}

export function useAdminExamDayDetail(
  examDayId: string | null,
  page = 1,
  enabled = true
) {
  return useQuery({
    queryKey: deviceVerificationKeys.examDayDetail(examDayId || "", page),
    queryFn: () => deviceVerificationService.getExamDayDetail(examDayId as string, page, 30),
    staleTime: 1000 * 30,
    retry: 1,
    enabled: enabled && Boolean(examDayId),
  });
}

export function useCreateExamDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateExamDayInput) =>
      deviceVerificationService.createExamDay(payload),
    onSuccess: (res) => {
      toast.success(res.message || "Exam Day session created.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(err.response?.data?.message || "Failed to create Exam Day session.");
    },
  });
}

export function useToggleExamDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ examDayId, isEnabled }: { examDayId: string; isEnabled: boolean }) =>
      deviceVerificationService.toggleExamDay(examDayId, isEnabled),
    onSuccess: (res) => {
      toast.success(res.message || "Exam Day updated.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(err.response?.data?.message || "Failed to toggle Exam Day.");
    },
  });
}

export function useEndExamDayEarly() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (examDayId: string) =>
      deviceVerificationService.endExamDayEarly(examDayId),
    onSuccess: (res) => {
      toast.info(res.message || "Exam Day ended.");
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      toast.error(err.response?.data?.message || "Failed to end Exam Day.");
    },
  });
}

export function useStudentActiveExamDay(enabled = true) {
  return useQuery({
    queryKey: deviceVerificationKeys.studentExamDayStatus(),
    queryFn: () => deviceVerificationService.getStudentExamDayStatus(),
    staleTime: 1000 * 60 * 2,
    // Poll every 2 minutes so the student navbar badge reflects Exam Day start/end windows
    refetchInterval: 1000 * 60 * 2,
    retry: 1,
    enabled,
  });
}

