"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  useExam,
  useExamAttempt,
  useStartExamAttempt,
  useSaveAnswer,
  useSubmitAttempt,
} from "@/lib/api/hooks/useExams";
import { examService } from "@/lib/api/services/examService";
import { executeRefreshToken } from "@/lib/api/client";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { ExamTakerView } from "./ExamTakerView";

/**
 * Unified Exam Page (standard flow): details and taker at the same route, using the normal
 * /exams API. Supervised exams (Exam Hall Mode) are sent to /exam/[examId] instead.
 */
export default function UnifiedExamPage() {
  const params = useParams();
  const examId = params.examId as string;
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.user);

  const { data: exam, isLoading: isLoadingExam } = useExam(examId);
  const isSupervised = !!exam?.requiresAccessCode;
  const { data: attempt, isLoading: isLoadingAttempt } = useExamAttempt(examId);

  const startAttemptMutation = useStartExamAttempt();
  const saveAnswerMutation = useSaveAnswer();
  const submitAttemptMutation = useSubmitAttempt();

  useEffect(() => {
    if (isSupervised) router.replace(`/exam/${examId}`);
  }, [isSupervised, examId, router]);

  if (isSupervised) {
    return (
      <div className="flex h-screen items-center justify-center bg-background-light dark:bg-background-dark">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <ExamTakerView
      examId={examId}
      mode="standard"
      exam={exam}
      attempt={attempt}
      isLoadingExam={isLoadingExam}
      isLoadingAttempt={isLoadingAttempt}
      studentId={currentUser?.id || null}
      isStarting={startAttemptMutation.isPending}
      onStart={({ onSuccess, onError }) => startAttemptMutation.mutate(examId, { onSuccess, onError })}
      saveAnswer={(data) => saveAnswerMutation.mutateAsync({ examId, data })}
      submitPaper={(paperId) => examService.submitSubjectPaperAttempt(examId, paperId)}
      submitAttempt={(answers) => submitAttemptMutation.mutateAsync({ examId, answers })}
      keepAlive={() => executeRefreshToken()}
      resultPath={`/dashboard/student/exams&quizzes/${examId}/result`}
      exitPath="/dashboard/student/exams&quizzes"
    />
  );
}
