"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, MonitorSmartphone } from "lucide-react";
import { HallCard, HallMessage, hallButtonClass } from "@/components/exam-hall/HallCard";
import { hallApi, hallErrorOf } from "@/lib/exam-hall/hallApi";
import { getDeviceRequest, recordServerTime, setExamSessionToken } from "@/lib/exam-hall/hallSession";

/**
 * Shown when the exam is already running on another device (policy BLOCK, docs 5.4).
 * Waits for the invigilator: polls every 5 s, backing off to 15 s, paused while hidden.
 */
export default function ExamHallBlockedPage() {
  const params = useParams();
  const examId = params.examId as string;
  const router = useRouter();
  const [state, setState] = useState<"PENDING" | "REJECTED" | "EXPIRED" | "UNKNOWN">("PENDING");
  const delayRef = useRef(5000);

  useEffect(() => {
    const requestId = getDeviceRequest(examId);
    if (!requestId) {
      setState("UNKNOWN");
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (cancelled) return;
      if (document.visibilityState === "hidden") {
        timer = setTimeout(poll, 5000);
        return;
      }
      try {
        const result = await hallApi.deviceChangeStatus(examId, requestId);
        if (result.status === "APPROVED" && result.examSession) {
          setExamSessionToken(result.examSession);
          recordServerTime(result.serverNow);
          router.replace(`/exam/${examId}/live`);
          return;
        }
        if (result.status === "SUBMITTED") {
          router.replace(`/exam/${examId}/done`);
          return;
        }
        if (result.status === "REJECTED" || result.status === "EXPIRED") {
          setState(result.status);
          return;
        }
      } catch (error) {
        const { status, body } = hallErrorOf(error);
        if (status === 404) {
          setState("UNKNOWN");
          return;
        }
        if (body.retryAfterSeconds) delayRef.current = Math.max(delayRef.current, body.retryAfterSeconds * 1000);
      }
      delayRef.current = Math.min(15000, delayRef.current + 2500);
      timer = setTimeout(poll, delayRef.current);
    };

    timer = setTimeout(poll, 1000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [examId, router]);

  return (
    <HallCard
      title="Exam running on another device"
      subtitle="Your exam has already started on a different device."
      showReminder={false}
    >
      <div className="flex justify-center mb-5">
        <div className="h-16 w-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
          <MonitorSmartphone className="h-8 w-8" />
        </div>
      </div>
      {state === "PENDING" && (
        <>
          <HallMessage>
            Ask your invigilator to move your exam to this device. This page continues by itself once they allow it.
          </HallMessage>
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Waiting for your invigilator…
          </p>
        </>
      )}
      {state === "REJECTED" && (
        <HallMessage tone="error">Your invigilator declined the move. Continue on your original device.</HallMessage>
      )}
      {(state === "EXPIRED" || state === "UNKNOWN") && (
        <>
          <HallMessage tone="error">This request is no longer active. Ask your invigilator, then enter the exam again.</HallMessage>
          <button type="button" className={`${hallButtonClass} mt-4`} onClick={() => router.replace(`/exam/${examId}`)}>
            Enter again
          </button>
        </>
      )}
    </HallCard>
  );
}
