"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, MonitorSmartphone } from "lucide-react";
import { HallCard, HallMessage, hallButtonClass } from "@/components/exam-hall/HallCard";
import { clearExamSession } from "@/lib/exam-hall/hallSession";
import { clearPaperSets } from "@/lib/exam-hall/paperSetStore";

/** End of a supervised exam on this device. Releases the exam-first redirect for this device. */
export default function ExamHallDonePage() {
  const params = useParams();
  const examId = params.examId as string;
  const reason = useSearchParams().get("reason");

  useEffect(() => {
    clearExamSession();
    void clearPaperSets();
  }, []);

  if (reason === "moved") {
    return (
      <HallCard title="Exam moved" subtitle="Your invigilator moved this exam to another device." showReminder={false}>
        <div className="flex justify-center mb-4">
          <MonitorSmartphone className="h-12 w-12 text-amber-500" />
        </div>
        <HallMessage>Continue on the other device. Your saved answers went with it.</HallMessage>
      </HallCard>
    );
  }

  const title = reason === "device" ? "Exam submitted" : reason === "time" ? "Time is up" : "Exam submitted";
  const message =
    reason === "device"
      ? "This exam was opened on another device, so it was submitted with the answers saved so far."
      : "Your answers have been recorded. You can close this page.";

  return (
    <HallCard title={title} subtitle="Well done for finishing." showReminder={false}>
      <div className="flex justify-center mb-4">
        <div className="h-16 w-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="h-9 w-9" />
        </div>
      </div>
      <HallMessage tone="success">{message}</HallMessage>
      <div className="mt-5 space-y-2">
        <Link href={`/dashboard/student/exams&quizzes/${examId}/result`} className={hallButtonClass}>
          View my result
        </Link>
        <Link href="/exam" className="block text-center text-sm font-semibold text-slate-500 hover:text-rose-600 py-2">
          Next student on this device
        </Link>
      </div>
    </HallCard>
  );
}
