"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, FileText, Loader2, UserRound } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { HallCard, HallMessage, hallButtonClass, hallInputClass } from "@/components/exam-hall/HallCard";
import { hallApi, hallErrorOf, IdentifyResult, LiveExamSummary } from "@/lib/exam-hall/hallApi";
import { hallErrorMessage, withHallRetry } from "@/lib/exam-hall/hallMessages";
import {
  currentExamSession,
  recordServerTime,
  rememberDeviceRequest,
  setDeviceSecret,
  setExamSessionToken,
  takeEntryStudentCode,
} from "@/lib/exam-hall/hallSession";

type Step = "code" | "confirm" | "access";

/**
 * Supervised exam gate (docs/EXAM_HALL_MODE.md, 5.1): confirm student code → confirmation card →
 * exam access code → enter. Same flow for single- and multi-paper exams.
 */
export default function ExamHallGatePage() {
  const params = useParams();
  const examId = params.examId as string;
  const router = useRouter();
  const lockedNotice = useSearchParams().get("locked") === "1";

  const [step, setStep] = useState<Step>("code");
  const [studentCode, setStudentCode] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [identity, setIdentity] = useState<IdentifyResult | null>(null);
  const [exam, setExam] = useState<LiveExamSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A device already running this (or another) exam goes straight back to it.
  useEffect(() => {
    const session = currentExamSession();
    if (session) {
      router.replace(`/exam/${session.examId}/live`);
      return;
    }
    const remembered = takeEntryStudentCode();
    if (remembered) {
      setStudentCode(remembered);
      void identify(remembered);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Start loading the exam screen's code while the student types.
  useEffect(() => {
    router.prefetch(`/exam/${examId}/live`);
  }, [router, examId]);

  const identify = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await withHallRetry(() => hallApi.identify(code));
      const match = data.liveExams.find((e) => e.id === examId);
      if (!match) {
        setError("This exam is not open for this student code right now.");
        return;
      }
      if (match.alreadyTaken) {
        setError("You have already taken this exam.");
        return;
      }
      setIdentity(data);
      setExam(match);
      setStep("confirm");
    } catch (err) {
      setError(hallErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const onCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (studentCode.trim()) void identify(studentCode.trim());
  };

  const enter = async (code: string) => {
    if (code.length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      // Idempotent on the server: a retried request resumes the same attempt.
      const session = await withHallRetry(() => hallApi.enter(examId, { studentCode: studentCode.trim(), accessCode: code }));
      if (session.deviceSecret) setDeviceSecret(session.deviceSecret);
      setExamSessionToken(session.examSession);
      recordServerTime(session.serverNow);
      router.replace(`/exam/${examId}/live`);
    } catch (err) {
      const { body } = hallErrorOf(err);
      if (body.deviceSecret) setDeviceSecret(body.deviceSecret);
      if (body.code === "EXAM_ON_OTHER_DEVICE" && body.requestId) {
        rememberDeviceRequest(examId, body.requestId);
        router.replace(`/exam/${examId}/blocked`);
        return;
      }
      if (body.code === "EXAM_SUBMITTED_DEVICE_SWITCH") {
        router.replace(`/exam/${examId}/done?reason=device`);
        return;
      }
      setAccessCode("");
      setError(hallErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (step === "confirm" && identity && exam) {
    return (
      <HallCard title="Is this you?" subtitle="Check your details and the exam before you start.">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
          {identity.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={identity.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <div className="h-14 w-14 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
              <UserRound className="h-7 w-7" />
            </div>
          )}
          <div>
            <p className="text-lg font-black text-slate-900 dark:text-white">{identity.firstName}</p>
            {exam.className && <p className="text-xs text-slate-500">{exam.className}</p>}
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-slate-900 dark:text-white">{exam.title}</p>
            <span className="text-[11px] font-bold rounded-full bg-emerald-500/10 text-emerald-600 px-2 py-0.5">
              {exam.attemptStatus === "IN_PROGRESS" ? "In progress" : "Live now"}
            </span>
          </div>
          {exam.durationMinutes ? (
            <p className="text-sm text-slate-500 flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> {exam.durationMinutes} minutes
            </p>
          ) : null}
          <ul className="space-y-1">
            {exam.papers.map((p) => (
              <li key={p.id} className="text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-400" /> {p.title}
                <span className="text-slate-400">· {p.questionCount} questions</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 space-y-2">
          <button type="button" className={hallButtonClass} onClick={() => setStep("access")}>
            <CheckCircle2 className="h-4 w-4" /> Yes, that&apos;s me
          </button>
          <button
            type="button"
            className="w-full text-sm font-semibold text-slate-500 hover:text-rose-600 py-2"
            onClick={() => {
              setStep("code");
              setIdentity(null);
              setExam(null);
              setStudentCode("");
            }}
          >
            No, use a different student code
          </button>
        </div>
      </HallCard>
    );
  }

  if (step === "access" && exam) {
    return (
      <HallCard title="Enter the exam code" subtitle={`The 6-digit code on the board for ${exam.title}.`}>
        <div className="flex justify-center">
          <InputOTP
            maxLength={6}
            value={accessCode}
            onChange={(v) => {
              const digits = v.replace(/\D/g, "");
              setAccessCode(digits);
              if (digits.length === 6) void enter(digits);
            }}
            inputMode="numeric"
            autoFocus
            disabled={loading}
          >
            <InputOTPGroup className="gap-1.5 sm:gap-2.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot
                  key={i}
                  index={i}
                  className="w-11 h-14 sm:w-12 sm:h-16 text-2xl font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>
        {error && <div className="mt-4"><HallMessage tone="error">{error}</HallMessage></div>}
        <button
          type="button"
          className={`${hallButtonClass} mt-5`}
          disabled={loading || accessCode.length !== 6}
          onClick={() => void enter(accessCode)}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Start exam
        </button>
        <button
          type="button"
          className="w-full text-sm font-semibold text-slate-500 hover:text-rose-600 py-3"
          onClick={() => setStep("confirm")}
          disabled={loading}
        >
          Back
        </button>
      </HallCard>
    );
  }

  return (
    <HallCard title="Supervised exam" subtitle="Confirm who you are to continue.">
      {lockedNotice && (
        <div className="mb-4">
          <HallMessage>
            You have a supervised exam in progress, so the rest of your account is paused until you submit. If the exam
            is open on another device, continue there.
          </HallMessage>
        </div>
      )}
      <form onSubmit={onCodeSubmit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Enter your student code</span>
          <input
            value={studentCode}
            onChange={(e) => setStudentCode(e.target.value)}
            placeholder="e.g. stu-ada-123456"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={`${hallInputClass} mt-2`}
          />
        </label>
        {error && <HallMessage tone="error">{error}</HallMessage>}
        <button type="submit" disabled={loading || !studentCode.trim()} className={hallButtonClass}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Continue
        </button>
      </form>
    </HallCard>
  );
}
