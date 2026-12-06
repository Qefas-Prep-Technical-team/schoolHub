"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Clock, Loader2 } from "lucide-react";
import { HallCard, HallMessage, hallButtonClass, hallInputClass } from "@/components/exam-hall/HallCard";
import { hallApi, IdentifyResult } from "@/lib/exam-hall/hallApi";
import { hallErrorMessage, withHallRetry } from "@/lib/exam-hall/hallMessages";
import { currentExamSession, rememberEntryStudentCode } from "@/lib/exam-hall/hallSession";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";

/** Entry for shared / lab devices: student code → today's live supervised exams (docs 5.2). */
export default function ExamHallEntryPage() {
  const router = useRouter();
  const [studentCode, setStudentCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdentifyResult | null>(null);

  // A signed-in student (e.g. from "Exam Mode" in the dashboard menu) does not need to type their code.
  const signedInStudentCode = useAuthStore((state) => state.user?.studentCode);

  useEffect(() => {
    const session = currentExamSession();
    if (session) {
      router.replace(`/exam/${session.examId}/live`);
      return;
    }
    if (signedInStudentCode) {
      setStudentCode(signedInStudentCode);
      void lookUp(signedInStudentCode);
    }
    // Run once on arrival; later changes to the field are the student's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, signedInStudentCode]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const code = studentCode.trim();
    if (code) void lookUp(code);
  };

  const lookUp = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await withHallRetry(() => hallApi.identify(code));
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(hallErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const openExam = (examId: string) => {
    rememberEntryStudentCode(studentCode.trim());
    router.push(`/exam/${examId}`);
  };

  if (result) {
    return (
      <HallCard title={`Hi ${result.firstName}`} subtitle="Choose the exam you are sitting today." backHref="/login/student">
        <div className="space-y-3">
          {result.liveExams.map((exam) => {
            const disabled = exam.alreadyTaken || !exam.isLive;
            return (
              <button
                key={exam.id}
                type="button"
                disabled={disabled}
                onClick={() => openExam(exam.id)}
                className="w-full text-left rounded-3xl border border-slate-200 dark:border-slate-800 px-5 py-4 hover:border-rose-300 dark:hover:border-rose-800 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 transition-all duration-300 disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:border-slate-200 flex items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{exam.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {exam.papers.length} paper{exam.papers.length === 1 ? "" : "s"}
                    {exam.durationMinutes ? ` · ${exam.durationMinutes} min` : ""}
                    {exam.className ? ` · ${exam.className}` : ""}
                  </p>
                  <p className="text-xs font-semibold mt-1">
                    {exam.alreadyTaken ? (
                      <span className="text-emerald-600">Already taken</span>
                    ) : exam.isLive ? (
                      <span className="text-rose-600 dark:text-rose-400">{exam.attemptStatus === "IN_PROGRESS" ? "In progress: continue" : "Live now"}</span>
                    ) : (
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Starts {exam.startsAt ? new Date(exam.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "soon"}
                      </span>
                    )}
                  </p>
                </div>
                {!disabled && (
                  <span className="h-9 w-9 shrink-0 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/20">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setStudentCode("");
          }}
          className="mt-6 w-full text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
        >
          Not you? Use a different student code
        </button>
      </HallCard>
    );
  }

  return (
    <HallCard
      title="Exam Mode"
      subtitle="Enter your student code to find your supervised exam"
      backHref="/login/student"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4 sm:gap-5 w-full">
        <input
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value)}
          placeholder="Student code (e.g. stu-ada-123456)"
          aria-label="Student code"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={hallInputClass}
        />
        {error && <HallMessage tone="error">{error}</HallMessage>}
        <button type="submit" disabled={loading || !studentCode.trim()} className={hallButtonClass}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Continue
        </button>
      </form>
    </HallCard>
  );
}
