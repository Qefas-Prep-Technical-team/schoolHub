"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Lock, PlayCircle } from "lucide-react";
import { hallAdminApi } from "@/lib/exam-hall/hallApi";

const DISMISS_KEY = "qefas_hall_prompt_dismissed";

/**
 * Student dashboard prompt (docs/EXAM_HALL_MODE.md, 5.5): a supervised exam is live and not yet
 * finished → "Enter exam / Not now". One light request per minute at most (cached by React Query).
 */
export function LiveExamPrompt() {
  const router = useRouter();
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    try {
      setDismissed(JSON.parse(sessionStorage.getItem(DISMISS_KEY) || "[]"));
    } catch {
      setDismissed([]);
    }
  }, []);

  const { data } = useQuery({
    queryKey: ["exam-hall", "live-for-me"],
    queryFn: () => hallAdminApi.liveForMe(),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const exam = data?.liveExams.find((e) => !dismissed.includes(e.id));
  if (!exam) return null;

  const notNow = () => {
    const next = [...dismissed, exam.id];
    setDismissed(next);
    try {
      sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm px-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-7 shadow-2xl text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-black text-slate-900 dark:text-white">
          {exam.title} is {exam.inProgress ? "in progress" : "live"}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          This is a supervised exam. Ask your admin or invigilator for the exam&apos;s one-time code.
        </p>
        <button
          type="button"
          onClick={() => router.push(`/exam/${exam.id}`)}
          className="mt-6 w-full h-12 rounded-xl bg-primary text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
        >
          <PlayCircle className="h-5 w-5" /> {exam.inProgress ? "Continue exam" : "Enter exam"}
        </button>
        <button type="button" onClick={notNow} className="mt-3 text-sm font-semibold text-slate-500 hover:text-primary">
          Not now
        </button>
      </div>
    </div>
  );
}
