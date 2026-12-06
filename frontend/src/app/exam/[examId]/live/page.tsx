"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudOff, Loader2, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import { ExamTakerView, ExamTakerAnswer } from "@/app/Exams&Quizzes/exam/[examId]/ExamTakerView";
import { hallApi, hallErrorOf, HallPaperSet } from "@/lib/exam-hall/hallApi";
import { withHallRetry } from "@/lib/exam-hall/hallMessages";
import {
  clearExamSession,
  decodeExamSession,
  getExamSessionToken,
  recordServerTime,
  serverOffsetMs,
  setExamSessionToken,
} from "@/lib/exam-hall/hallSession";
import { HallSaveQueue, QueueStatus, StopReason } from "@/lib/exam-hall/saveQueue";
import { clearPaperSets, loadPaperSet, preloadImages, savePaperSet } from "@/lib/exam-hall/paperSetStore";

/**
 * Supervised exam in progress (docs/EXAM_HALL_MODE.md, 9.2). Renders the same exam taker as the
 * standard flow; only the data source (exam-session API, cached paper set) and the save transport
 * (batched queue with offline support) differ.
 */
export default function ExamHallLivePage() {
  const params = useParams();
  const examId = params.examId as string;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [sessionReady, setSessionReady] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [queueStatus, setQueueStatus] = useState<QueueStatus>("idle");
  const [expiryOverride, setExpiryOverride] = useState<string | null>(null);
  const queueRef = useRef<HallSaveQueue | null>(null);

  const leave = useCallback(
    (path: string) => {
      clearExamSession();
      void clearPaperSets();
      router.replace(path);
    },
    [router],
  );

  // 1. Make sure this device holds a valid exam session for this exam (resume if it expired).
  useEffect(() => {
    let cancelled = false;
    const ensureSession = async () => {
      const token = getExamSessionToken();
      const payload = decodeExamSession(token);
      if (!payload) {
        router.replace(`/exam/${examId}`);
        return;
      }
      if (payload.examId !== examId) {
        router.replace(`/exam/${payload.examId}/live`);
        return;
      }
      if (payload.exp * 1000 <= Date.now() + 60_000) {
        try {
          const session = await withHallRetry(() => hallApi.resume());
          setExamSessionToken(session.examSession);
          recordServerTime(session.serverNow);
        } catch (error) {
          const { body } = hallErrorOf(error);
          if (body.code === "DEVICE_MOVED") return leave(`/exam/${examId}/done?reason=moved`);
          if (body.code === "ALREADY_SUBMITTED") return leave(`/exam/${examId}/done`);
          return leave(`/exam/${examId}`);
        }
      }
      if (!cancelled) {
        setAttemptId(payload.attemptId);
        setSessionReady(true);
      }
    };
    void ensureSession();
    return () => {
      cancelled = true;
    };
  }, [examId, router, leave]);

  // 2. Question set: downloaded once (no answers in it), kept in IndexedDB for offline refreshes.
  const paperSetQuery = useQuery({
    queryKey: ["exam-hall", examId, "paper-set", attemptId],
    enabled: sessionReady && !!attemptId,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    retry: 2,
    queryFn: async (): Promise<HallPaperSet> => {
      try {
        const set = await withHallRetry(() => hallApi.paperSet(examId));
        void savePaperSet(examId, attemptId!, set);
        preloadImages(set);
        return set;
      } catch (error) {
        const offlineCopy = await loadPaperSet(examId, attemptId!);
        if (offlineCopy) return offlineCopy;
        throw error;
      }
    },
  });

  // 3. Attempt state and saved answers.
  const attemptQuery = useQuery({
    queryKey: ["exam-hall", examId, "attempt"],
    enabled: sessionReady,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: 3,
    queryFn: async () => {
      const state = await withHallRetry(() => hallApi.attempt(examId));
      recordServerTime(state.serverNow);
      return state;
    },
  });

  const attemptStatus = attemptQuery.data?.status;
  useEffect(() => {
    if (attemptStatus === "SUBMITTED" || attemptStatus === "SCORED") leave(`/exam/${examId}/done`);
  }, [attemptStatus, examId, leave]);

  useEffect(() => {
    if (!attemptQuery.error) return;
    const { body, status } = hallErrorOf(attemptQuery.error);
    if (body.code === "DEVICE_MOVED") leave(`/exam/${examId}/done?reason=moved`);
    else if (status === 401) leave(`/exam/${examId}`);
  }, [attemptQuery.error, examId, leave]);

  // 4. Save queue.
  useEffect(() => {
    if (!sessionReady) return;
    const queue = new HallSaveQueue(examId);
    queueRef.current = queue;
    queue.start();
    const offStatus = queue.onStatus(setQueueStatus);
    const offExpiry = queue.onExpiry((expiresAt) => setExpiryOverride(expiresAt));
    const offStop = queue.onStop((reason: StopReason) => {
      if (reason === "DEVICE_MOVED") leave(`/exam/${examId}/done?reason=moved`);
      else if (reason === "ALREADY_SUBMITTED") leave(`/exam/${examId}/done`);
      else if (reason === "TIME_UP") leave(`/exam/${examId}/done?reason=time`);
      else leave(`/exam/${examId}`);
    });
    void queue.flush(true); // answers left over from before a refresh
    return () => {
      offStatus();
      offExpiry();
      offStop();
      void queue.flush(true);
      queue.dispose();
      queueRef.current = null;
    };
  }, [sessionReady, examId, leave]);

  // 5. Shortly before time runs out, re-read the attempt once to pick up any time extension.
  const serverExpiresAt = expiryOverride ?? attemptQuery.data?.expiresAt ?? null;
  useEffect(() => {
    if (!serverExpiresAt) return;
    const msLeft = Date.parse(serverExpiresAt) - (Date.now() + serverOffsetMs());
    const checkIn = msLeft - 45_000;
    if (checkIn <= 0) return;
    const timer = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: ["exam-hall", examId, "attempt"] });
    }, checkIn);
    return () => clearTimeout(timer);
  }, [serverExpiresAt, examId, queryClient]);

  // Keep the exam session valid past a time extension (session lasts until expiry + 10 min).
  useEffect(() => {
    if (!serverExpiresAt) return;
    const payload = decodeExamSession(getExamSessionToken());
    if (!payload) return;
    if (payload.exp * 1000 < Date.parse(serverExpiresAt) + 5 * 60_000) {
      hallApi
        .resume()
        .then((s) => setExamSessionToken(s.examSession))
        .catch(() => undefined);
    }
  }, [serverExpiresAt]);

  // Shape the hall data like the standard exam/attempt objects the taker expects.
  const paperSet = paperSetQuery.data;
  const attemptState = attemptQuery.data;
  const exam = useMemo(() => {
    if (!paperSet) return undefined;
    return {
      id: paperSet.exam.id,
      title: paperSet.exam.title,
      class: paperSet.exam.className ? { name: paperSet.exam.className } : undefined,
      durationMinutes: paperSet.exam.durationMinutes ?? undefined,
      startDate: paperSet.exam.startDate ?? undefined,
      endDate: paperSet.exam.endDate ?? undefined,
      allowImmediateResult: true,
      subjectPapers: paperSet.papers,
    };
  }, [paperSet]);

  const attempt = useMemo(() => {
    if (!attemptState || !paperSet) return attemptState === null ? null : undefined;
    const byPaper = new Map(paperSet.papers.map((p) => [p.id, p]));
    const order = new Map(paperSet.papers.map((p, i) => [p.id, i]));
    const subjectAttempts = [...attemptState.subjectAttempts]
      .sort((a, b) => (order.get(a.subjectPaperId) ?? 0) - (order.get(b.subjectPaperId) ?? 0))
      .map((sa) => ({ ...sa, subjectPaper: byPaper.get(sa.subjectPaperId) }));
    const expires = serverExpiresAt;
    return {
      id: attemptState.attemptId,
      studentId: attemptState.studentId,
      status: attemptState.status,
      startedAt: attemptState.startedAt,
      // Server time → this device's clock, so a wrong device clock does not change the time left.
      expiresAt: expires ? new Date(Date.parse(expires) - serverOffsetMs()).toISOString() : null,
      remainingSeconds: null,
      subjectAttempts,
    };
  }, [attemptState, paperSet, serverExpiresAt]);

  const saveAnswer = useCallback(
    (data: ExamTakerAnswer) => queueRef.current?.enqueue(data) ?? Promise.reject(new Error("Not ready")),
    [],
  );

  const submitPaper = useCallback(
    async (paperId: string) => {
      await queueRef.current?.flush(true);
      return withHallRetry(() => hallApi.submitPaper(examId, paperId));
    },
    [examId],
  );

  const submitAttempt = useCallback(
    async (answers: ExamTakerAnswer[]) => {
      const queue = queueRef.current;
      await queue?.flush(true);
      // Everything still queued goes with the submit as a safety net (the server keeps the newest).
      const merged = new Map<string, ExamTakerAnswer>();
      answers.forEach((a) => merged.set(a.questionId, a));
      queue?.pendingAnswers().forEach((a) => merged.set(a.questionId, a));
      try {
        await withHallRetry(() => hallApi.submit(examId, Array.from(merged.values())), 6);
      } catch (error) {
        const { body, offline } = hallErrorOf(error);
        if (body.code === "DEVICE_MOVED") {
          leave(`/exam/${examId}/done?reason=moved`);
        }
        throw new Error(
          offline
            ? "No connection. Your answers are safe on this device; reconnect and press Retry."
            : body.message || "Could not submit",
        );
      }
      queue?.clear();
      clearExamSession();
      void clearPaperSets();
      toast.success("Exam submitted successfully!", { toastId: "exam-submit-success" });
    },
    [examId, leave],
  );

  const banner =
    queueStatus === "offline" ? (
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-200">
        <CloudOff className="h-5 w-5 mt-0.5 shrink-0" />
        <p className="text-sm font-semibold">
          Offline: your answers are saved on this device and will be sent when the connection returns.
        </p>
      </div>
    ) : queueStatus === "error" ? (
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-slate-700 dark:text-slate-300">
        <RefreshCw className="h-5 w-5 mt-0.5 shrink-0 animate-spin" />
        <p className="text-sm font-semibold">Saving is slow right now. Keep going: your answers are kept on this device.</p>
      </div>
    ) : null;

  if (!sessionReady || paperSetQuery.isLoading || attemptQuery.isLoading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm text-slate-500">Loading your exam…</p>
      </div>
    );
  }

  if (paperSetQuery.isError || attemptQuery.isError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <CloudOff className="h-10 w-10 text-amber-500" />
        <p className="font-semibold text-slate-700 dark:text-slate-200">Could not load the exam. Check the connection.</p>
        <button
          type="button"
          className="rounded-xl bg-primary px-6 py-3 font-bold text-white"
          onClick={() => {
            void paperSetQuery.refetch();
            void attemptQuery.refetch();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <ExamTakerView
      examId={examId}
      mode="hall"
      exam={exam}
      attempt={attempt}
      isLoadingExam={false}
      isLoadingAttempt={false}
      studentId={attemptState?.studentId}
      saveAnswer={saveAnswer}
      submitPaper={submitPaper}
      submitAttempt={submitAttempt}
      resultPath={`/exam/${examId}/done`}
      exitPath={`/exam/${examId}/live`}
      banner={banner}
    />
  );
}
