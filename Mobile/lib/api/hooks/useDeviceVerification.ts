import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import {
  deviceVerificationService,
  AdminListDeviceVerificationsParams,
  ListExamDaysParams,
  CreateExamDayInput,
} from "../services/deviceVerificationService";
import { showErrorToast, showSuccessToast, showInfoToast } from "@/lib/utils/toast";

export const deviceVerificationKeys = {
  all: ["adminDeviceVerifications"] as const,
  list: (params: AdminListDeviceVerificationsParams) =>
    ["adminDeviceVerifications", params] as const,
  examDaysAll: ["adminExamDays"] as const,
  examDaysList: (params: ListExamDaysParams) =>
    ["adminExamDays", "list", params] as const,
  examDayOptions: () => ["adminExamDays", "options"] as const,
  examDayDetail: (examDayId: string, page: number) =>
    ["adminExamDays", "detail", examDayId, page] as const,
  studentExamDayStatus: () => ["studentExamDayStatus"] as const,
};

export function useUpdateSchoolDeviceAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (allow: boolean) =>
      deviceVerificationService.updateStudentPreference(allow),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["studentProfile"] });
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
      showSuccessToast({
        title: "Security Updated",
        message: res.message || "School device access updated.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Update Failed",
        message:
          err.response?.data?.message ||
          "Failed to update school device access setting.",
      });
    },
  });
}

export function useAdminDeviceVerifications(
  params: AdminListDeviceVerificationsParams
) {
  return useQuery({
    queryKey: deviceVerificationKeys.list(params),
    queryFn: () => deviceVerificationService.getAdminRequests(params),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}

export function useApproveDeviceVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      deviceVerificationService.approveSingle(requestId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
      showSuccessToast({
        title: "Approved",
        message: res.message || "Student device approved.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Approval Failed",
        message: err.response?.data?.message || "Failed to approve request.",
      });
    },
  });
}

export function useDenyDeviceVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason?: string }) =>
      deviceVerificationService.denySingle(requestId, reason),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
      showInfoToast({
        title: "Denied",
        message: res.message || "Student device request denied.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Action Failed",
        message: err.response?.data?.message || "Failed to deny request.",
      });
    },
  });
}

export function useBatchApproveDeviceVerifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestIds: string[]) =>
      deviceVerificationService.batchApprove(requestIds),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
      showSuccessToast({
        title: "Batch Approved",
        message: res.message || "Selected requests approved.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Batch Approval Failed",
        message: err.response?.data?.message || "Failed to batch approve.",
      });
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
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
      showSuccessToast({
        title: "Date Requests Approved",
        message: res.message || "Requests for selected date approved.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Approval Failed",
        message:
          err.response?.data?.message ||
          "Failed to approve requests for that date.",
      });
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
    queryFn: () =>
      deviceVerificationService.getExamDayDetail(examDayId as string, page, 25),
    staleTime: 1000 * 60 * 2,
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
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
      showSuccessToast({
        title: "Exam Day Ready",
        message: res.message || "Exam Day session created.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Setup Failed",
        message: err.response?.data?.message || "Failed to create Exam Day.",
      });
    },
  });
}

export function useToggleExamDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ examDayId, isEnabled }: { examDayId: string; isEnabled: boolean }) =>
      deviceVerificationService.toggleExamDay(examDayId, isEnabled),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
      showSuccessToast({
        title: "Exam Day Updated",
        message: res.message || "Exam Day updated.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Update Failed",
        message: err.response?.data?.message || "Failed to update Exam Day.",
      });
    },
  });
}

export function useEndExamDayEarly() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (examDayId: string) =>
      deviceVerificationService.endExamDayEarly(examDayId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
      showInfoToast({
        title: "Exam Day Ended",
        message: res.message || "Exam Day ended immediately.",
      });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showErrorToast({
        title: "Action Failed",
        message: err.response?.data?.message || "Failed to end Exam Day.",
      });
    },
  });
}

export function useStudentActiveExamDay(enabled = true) {
  return useQuery({
    queryKey: deviceVerificationKeys.studentExamDayStatus(),
    queryFn: () => deviceVerificationService.getStudentExamDayStatus(),
    staleTime: 1000 * 60 * 2,
    retry: 1,
    enabled,
  });
}

