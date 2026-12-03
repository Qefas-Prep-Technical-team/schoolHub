import React, { useEffect, useState, useRef, useCallback } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { School, Clock, RefreshCw, XCircle, ShieldCheck } from "lucide-react-native";
import { useNetwork } from "@/hooks/use-network";
import {
  deviceVerificationService,
  SchoolVerificationRequestData,
  DeviceVerificationStatus,
  CompleteSchoolVerificationResponse,
} from "@/lib/api/services/deviceVerificationService";

interface SchoolVerificationWaitViewProps {
  preAuthToken: string;
  schoolName?: string;
  authContext?: "DEVICE" | "TWO_FACTOR";
  onApprovedComplete: (res: CompleteSchoolVerificationResponse) => void;
  onSwitchToEmailOtp: () => void;
}

export function SchoolVerificationWaitView({
  preAuthToken,
  schoolName,
  authContext = "DEVICE",
  onApprovedComplete,
  onSwitchToEmailOtp,
}: SchoolVerificationWaitViewProps) {
  const { isConnected } = useNetwork();
  const [requestData, setRequestData] = useState<SchoolVerificationRequestData | null>(null);
  const [status, setStatus] = useState<DeviceVerificationStatus>("PENDING");
  const [denialReason, setDenialReason] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const completedRef = useRef(false);
  const onApprovedRef = useRef(onApprovedComplete);
  onApprovedRef.current = onApprovedComplete;

  const finalizeApproval = useCallback(
    async (requestId: string) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setIsCompleting(true);
      try {
        const res = await deviceVerificationService.completeSchoolVerification(
          requestId,
          preAuthToken
        );
        if (res.success) {
          onApprovedRef.current(res);
        } else {
          completedRef.current = false;
          setErrorMsg(res.message || "Could not finalize sign-in.");
        }
      } catch (err: unknown) {
        completedRef.current = false;
        const apiErr = err as { response?: { data?: { message?: string } } };
        setErrorMsg(
          apiErr.response?.data?.message ||
            "Approval received, but completing sign-in failed."
        );
      } finally {
        setIsCompleting(false);
      }
    },
    [preAuthToken]
  );

  const createRequest = useCallback(async () => {
    if (!isConnected) {
      setErrorMsg("No internet connection. Please reconnect and try again.");
      setIsInitializing(false);
      return;
    }
    setIsInitializing(true);
    setErrorMsg(null);
    setDenialReason(null);
    completedRef.current = false;

    try {
      const res = await deviceVerificationService.requestSchoolVerification(
        preAuthToken,
        authContext
      );
      if (res.success && res.data) {
        setRequestData(res.data);
        setStatus(res.data.status);
        const rem = Math.max(
          0,
          Math.floor((new Date(res.data.expiresAt).getTime() - Date.now()) / 1000)
        );
        setSecondsLeft(rem);
      } else {
        setErrorMsg(res.message || "Unable to send school verification request.");
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setErrorMsg(
        apiErr.response?.data?.message ||
          "Failed to contact your school for device verification."
      );
    } finally {
      setIsInitializing(false);
    }
  }, [preAuthToken, authContext, isConnected]);

  useEffect(() => {
    createRequest();
  }, [createRequest]);

  useEffect(() => {
    if (status !== "PENDING" || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStatus("EXPIRED");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [status, secondsLeft]);

  // Active status polling while waiting on this verification screen (guarded by network state)
  useEffect(() => {
    const reqId = requestData?.requestId;
    if (!reqId || !preAuthToken || status !== "PENDING" || !isConnected) return;

    const timer = setInterval(async () => {
      if (completedRef.current) return;
      try {
        const res = await deviceVerificationService.getSchoolVerificationStatus(
          reqId,
          preAuthToken
        );
        const st = res.data?.status;
        if (st === "APPROVED") {
          setStatus("APPROVED");
          finalizeApproval(reqId);
        } else if (st === "DENIED") {
          setStatus("DENIED");
          setDenialReason(res.data?.denialReason || "Denied by school administrator.");
        } else if (st === "EXPIRED" || st === "CANCELLED") {
          setStatus(st);
          setDenialReason(res.data?.denialReason || null);
        }
      } catch {
        // Ignore transient poll failure
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [requestData?.requestId, preAuthToken, status, isConnected, finalizeApproval]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (isInitializing) {
    return (
      <View className="py-10 items-center justify-center gap-3">
        <ActivityIndicator size="large" color="#db2777" />
        <Text className="text-sm font-bold text-slate-700 dark:text-slate-200 text-center">
          Sending verification request to {schoolName || "your school"}...
        </Text>
      </View>
    );
  }

  if (errorMsg || status === "DENIED" || status === "EXPIRED" || status === "CANCELLED") {
    return (
      <View className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 items-center gap-4">
        <View className="h-14 w-14 rounded-2xl bg-amber-100 dark:bg-amber-950/50 items-center justify-center">
          {status === "EXPIRED" ? (
            <Clock size={26} color="#d97706" />
          ) : (
            <XCircle size={26} color="#e11d48" />
          )}
        </View>
        <Text className="text-lg font-black text-slate-900 dark:text-white text-center">
          {errorMsg
            ? "Request Could Not Be Sent"
            : status === "EXPIRED"
              ? "Request Expired"
              : "Request Denied"}
        </Text>
        <Text className="text-xs text-slate-600 dark:text-slate-400 text-center leading-5">
          {errorMsg ||
            denialReason ||
            "Your request timed out. You can send a new request or verify with your email code."}
        </Text>
        <View className="w-full gap-2.5 pt-1">
          <TouchableOpacity
            onPress={createRequest}
            className="h-12 rounded-2xl bg-pink-600 flex-row items-center justify-center gap-2"
          >
            <RefreshCw size={16} color="#ffffff" />
            <Text className="font-bold text-sm text-white">Send New Request</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onSwitchToEmailOtp}
            className="h-12 rounded-2xl border border-slate-200 dark:border-slate-700 items-center justify-center"
          >
            <Text className="font-bold text-sm text-slate-700 dark:text-slate-200">
              Use Email Code Instead
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 items-center gap-4">
      <View className="h-16 w-16 rounded-2xl bg-pink-100 dark:bg-pink-950/60 items-center justify-center">
        {isCompleting || status === "APPROVED" ? (
          <ShieldCheck size={30} color="#10b981" />
        ) : (
          <School size={30} color="#db2777" />
        )}
      </View>

      <Text className="text-xl font-black text-slate-900 dark:text-white text-center">
        {isCompleting || status === "APPROVED"
          ? "Approved! Signing you in..."
          : "Waiting for School Confirmation"}
      </Text>
      <Text className="text-xs text-slate-600 dark:text-slate-400 text-center leading-5">
        Your request has been sent to{" "}
        <Text className="font-bold text-slate-900 dark:text-white">
          {requestData?.schoolName || schoolName || "your school"}
        </Text>
        . Stay on this screen — you will be signed in automatically once approved.
      </Text>

      {requestData && (
        <View className="w-full rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 items-center gap-1.5">
          <Text className="text-[10px] font-black uppercase tracking-widest text-slate-500">
            Verification Reference Code
          </Text>
          <Text className="text-3xl font-black tracking-widest text-pink-600 dark:text-pink-400">
            {requestData.verificationCode}
          </Text>
          <Text className="text-xs font-semibold text-slate-500 mt-1">
            Expires in {formatTimer(secondsLeft)}
          </Text>
        </View>
      )}

      <View className="flex-row items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40">
        <ActivityIndicator size="small" color="#10b981" />
        <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
          Listening live for school approval...
        </Text>
      </View>
    </View>
  );
}

export default SchoolVerificationWaitView;

