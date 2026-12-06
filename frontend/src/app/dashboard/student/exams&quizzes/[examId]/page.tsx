"use client";

import { useParams, useRouter } from "next/navigation";
import { useExam, useExamAttempt, useStartExamAttempt } from "@/lib/api/hooks/useExams";
import { useStudentProfile } from "@/lib/api/hooks/useStudent";
import { Loader2, AlertCircle, Clock, FileText, Calendar, Info, PlayCircle, ChevronLeft, Lock, RefreshCw, ShieldAlert } from "lucide-react";
import { format, isAfter } from "date-fns";
import { Button as ShcnButton } from "@/components/ui/button";
import ExamDetails from '@/app/Exams&Quizzes/exam/[examId]/start/components/ExamDetails';
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import { useMemo, useState } from "react";
import { toast } from "react-toastify";

/**
 * ExamDetailsPage
 * Central entry point for student exams.
 * Shows details before starting or redirects to results.
 */
export default function ExamDetailsPage() {
  const { examId } = useParams();
  const router = useRouter();
  
  const { data: exam, isLoading: isLoadingExam, refetch: refetchExam, isFetching: isFetchingExam } = useExam(examId as string);
  const { data: attempt, isLoading: isLoadingAttempt, refetch: refetchAttempt } = useExamAttempt(examId as string);
  const { data: studentProfile } = useStudentProfile();
  const startAttemptMutation = useStartExamAttempt();
  const [isViewingResult, setIsViewingResult] = useState(false);
  const [isCheckingAgain, setIsCheckingAgain] = useState(false);

  // ─── Department guard ────────────────────────────────────────────────────────
  // If the student has a department locked in, ensure this exam's subject belongs
  // to their department. If it doesn't, block access.
  const departmentBlock = useMemo(() => {
    const rawProfile = studentProfile as any;
    const studentDeptId: string | null = rawProfile?.departmentId || rawProfile?.department?.id || null;
    if (!studentDeptId || !exam) return null; // No department set — allow all

    const rawExam = exam as any;

    // Build the set of department IDs this exam is explicitly restricted to
    const examDeptIds: string[] = (rawExam.departments || []).map(
      (d: any) => d.departmentId || d.department?.id || d.id
    ).filter(Boolean);

    // If exam has explicit department restrictions and student's dept is not in them, block
    if (examDeptIds.length > 0 && !examDeptIds.includes(studentDeptId)) {
      return { reason: 'This assessment is restricted to a specific department/faculty that does not include yours.' };
    }

    // If scope is DEPARTMENT, also verify
    if (rawExam.scope === 'DEPARTMENT' && examDeptIds.length > 0 && !examDeptIds.includes(studentDeptId)) {
      return { reason: 'This assessment is scoped to a department that you are not enrolled in.' };
    }

    return null; // Access allowed
  }, [studentProfile, exam]);

  const papers = useMemo(() => {
    const rawExam = exam as any;
    return (rawExam?.subjectPapers || rawExam?.subjectExamPapers || []) as any[];
  }, [exam]);

  const totalQuestions = useMemo(() => {
    if (typeof exam?.totalQuestions === "number" && exam.totalQuestions > 0) return exam.totalQuestions;
    return papers.reduce((sum: number, p: any) => sum + (p.questions?.length || p.totalQuestions || p.questionsCount || 0), 0);
  }, [exam?.totalQuestions, papers]);

  const totalDuration = useMemo(() => {
    if (exam?.durationMinutes && exam.durationMinutes > 0) return exam.durationMinutes;
    return papers.reduce((sum: number, p: any) => sum + (p.durationMinutes || 0), 0) || 0;
  }, [exam?.durationMinutes, papers]);

  const startDate = useMemo(() => exam?.startDate ? new Date(exam.startDate) : null, [exam?.startDate]);
  const endDate = useMemo(() => exam?.endDate ? new Date(exam.endDate) : null, [exam?.endDate]);
  const isStarted = useMemo(() => !startDate || isAfter(new Date(), startDate), [startDate]);
  const isEnded = useMemo(() => !!(endDate && isAfter(new Date(), endDate)), [endDate]);

  // Exam is available if it has started, has not ended, has questions or papers, and is not unpublished/draft
  const isAvailable = useMemo(() => {
    if (!exam) return false;
    if (exam.status && !["PUBLISHED", "ONGOING"].includes(exam.status)) return false;
    if (!isStarted) return false;
    if (isEnded) return false;
    return true;
  }, [exam, isStarted, isEnded]);

  const handleCheckAgain = async () => {
    setIsCheckingAgain(true);
    try {
      await Promise.all([refetchExam(), refetchAttempt()]);
      toast.info("Exam status updated!");
    } catch {
      toast.error("Failed to recheck exam status.");
    } finally {
      setIsCheckingAgain(false);
    }
  };

  const handleStartAction = () => {
    if (!isAvailable) {
      if (!isStarted) {
        toast.warning("The exam hasn't started yet!");
      } else if (isEnded) {
        toast.error("This exam has concluded and is no longer available.");
      } else {
        toast.warning("This exam is currently not available.");
      }
      return;
    }

    // Supervised exam (Exam Hall Mode): entry needs the student code + the room's one-time code.
    if (exam?.requiresAccessCode) {
      router.push(`/exam/${examId}`);
      return;
    }

    // If attempt exists and in progress, just go to the taker
    if (attempt?.status === "IN_PROGRESS") {
      router.push(`/Exams&Quizzes/exam/${examId}`);
      return;
    }

    // Start a new attempt
    startAttemptMutation.mutate(examId as string, {
      onSuccess: () => {
        router.push(`/Exams&Quizzes/exam/${examId}`);
      }
    });
  };

  const handleViewResult = () => {
    setIsViewingResult(true);
    router.push(`/dashboard/student/exams&quizzes/${examId}/result`);
  };

  if (isLoadingExam || isLoadingAttempt) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-slate-500 animate-pulse">Loading exam details...</p>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <AlertCircle size={48} className="text-red-500" />
        <h2 className="text-2xl font-bold">Exam Not Found</h2>
        <ShcnButton onClick={() => router.push('/dashboard/student/exams&quizzes')}>Return to Dashboard</ShcnButton>
      </div>
    );
  }

  // Department access guard — block students trying to take exams outside their assigned department
  if (departmentBlock) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6 px-4 text-center">
        <div className="w-20 h-20 rounded-full bg-rose-100 dark:bg-rose-500/10 flex items-center justify-center">
          <ShieldAlert className="w-10 h-10 text-rose-500" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Access Restricted</h2>
          <p className="text-slate-500 dark:text-zinc-400 max-w-md text-sm leading-relaxed">
            {departmentBlock.reason}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <ShcnButton variant="outline" onClick={() => router.back()} className="rounded-xl">
            <ChevronLeft className="w-4 h-4 mr-1" />
            Go Back
          </ShcnButton>
          <ShcnButton onClick={() => router.push('/dashboard/student/exams&quizzes')} className="rounded-xl">
            View My Exams
          </ShcnButton>
        </div>
      </div>
    );
  }


  const isTaken = attempt?.status === "SUBMITTED" || attempt?.status === "SCORED" || attempt?.status === "EXPIRED";
  const resultsReleased = attempt?.status === "SCORED" && (
    exam?.allowImmediateResult 
      ? true 
      : exam?.resultReleaseAt 
        ? new Date() >= new Date(exam.resultReleaseAt) 
        : false
  );

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark p-6 lg:p-12 animate-in fade-in duration-500">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Header Section */}
        <div className="flex items-center gap-4">
           <ShcnButton variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
              <ChevronLeft size={24} />
           </ShcnButton>
           <div>
              <h1 className="text-3xl font-bold text-[#111827] dark:text-white">{exam.title}</h1>
              <p className="text-slate-500">{exam.description || "Review the details before starting."}</p>
           </div>
        </div>

        {/* Stats Grid */}
        <ExamDetails 
          classLabel={`${exam.class?.name || "N/A"} ${exam.class?.section || ""}`}
          durationMinutes={totalDuration}
          subjectName={papers[0]?.subject?.name || papers[0]?.title || "Multiple Subjects"}
          totalQuestions={totalQuestions}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
           {/* Left Column: Structure */}
           <div className="space-y-6">
              <h2 className="text-xl font-bold flex items-center gap-2">
                 <FileText size={20} className="text-primary" />
                 Exam Structure
              </h2>
              <div className="grid grid-cols-1 gap-4">
                 {papers.map((paper: any) => {
                   const qCount = paper.questions?.length ?? paper.totalQuestions ?? paper.questionsCount ?? 0;
                   return (
                     <div key={paper.id || paper.examId || Math.random()} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1F2937] flex justify-between items-center shadow-sm">
                        <div className="flex flex-col">
                           <span className="font-bold">
                              {paper.title || paper.subject?.name || "Unnamed Paper"}
                           </span>
                           <span className="text-xs text-slate-500">{paper.durationMinutes || 0} Minutes</span>
                        </div>
                        <span className="text-xs font-bold bg-primary/10 text-primary px-3 py-1 rounded-lg">
                           {qCount} Questions
                        </span>
                     </div>
                   );
                 })}
              </div>
           </div>

           {/* Right Column: Timing & Info */}
           <div className="space-y-6">
              <h2 className="text-xl font-bold flex items-center gap-2">
                 <Info size={20} className="text-primary" />
                 Timing & Information
              </h2>
              <div className="space-y-4">
                 <div className="flex items-center gap-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/20 text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-blue-900/30">
                    <Calendar size={20} />
                    <div>
                       <p className="text-[10px] font-black uppercase">Schedule</p>
                       <p className="font-bold">{startDate ? format(startDate, "PPP p") : "Available Now"}</p>
                    </div>
                 </div>
                 <div className={`flex items-center gap-4 p-4 rounded-xl border ${
                    isTaken
                      ? "bg-green-50 dark:bg-green-950/20 text-green-800 dark:text-green-300 border-green-100 dark:border-green-900/30"
                      : attempt?.status === "IN_PROGRESS"
                      ? "bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:amber-300 border-amber-100 dark:border-amber-900/30"
                      : "bg-blue-50 dark:bg-blue-950/20 text-blue-800 dark:text-blue-300 border-blue-100 dark:border-blue-900/30"
                 }`}>
                    <Clock size={20} />
                    <div>
                       <p className="text-[10px] font-black uppercase">Your Status</p>
                       <p className="font-bold">
                          {isTaken
                             ? "Completed & Submitted"
                             : attempt?.status === "IN_PROGRESS"
                             ? "Attempt in Progress"
                             : "Not Started"}
                       </p>
                    </div>
                 </div>
              </div>
           </div>
        </div>

        {/* Instructions */}
        {(exam.instructions || papers[0]?.instructions) && (
          <div className="p-6 rounded-2xl bg-primary/5 border border-primary/10 space-y-3">
             <h3 className="text-sm font-black uppercase tracking-widest text-primary flex items-center gap-2">
                <Info size={16} /> Instructions
             </h3>
             <LaTeXRenderer 
                content={exam.instructions || papers[0]?.instructions}
                className="text-slate-700 dark:text-slate-300"
             />
          </div>
        )}

        {/* Action Button Section */}
        <div className="pt-12 flex flex-col items-center space-y-6">
           {isTaken ? (
             <div className="text-center space-y-4">
                <div className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-green-500/10 text-green-600 font-bold border border-green-500/20">
                   <span className="material-symbols-outlined">check_circle</span>
                   Examination Completed
                </div>
                <p className="text-slate-500">You have already submitted this exam.</p>
                
                {attempt?.status === "SUBMITTED" ? (
                  <div className="mt-6 flex flex-col items-center justify-center p-6 bg-amber-50 dark:bg-amber-900/10 rounded-2xl border border-amber-200 dark:border-amber-800">
                    <Clock className="text-amber-500 mb-3" size={32} />
                    <h3 className="font-bold text-lg mb-1 text-amber-900 dark:text-amber-100">Grading in Progress</h3>
                    <p className="text-sm text-amber-700 dark:text-amber-300 text-center max-w-sm">
                      Your submission has been received and is waiting to be graded by the instructor.
                    </p>
                  </div>
                ) : resultsReleased ? (
                  <ShcnButton 
                    size="lg" 
                    onClick={handleViewResult} 
                    disabled={isViewingResult}
                    className="rounded-xl font-bold min-w-[160px]"
                  >
                    {isViewingResult ? <Loader2 className="animate-spin h-5 w-5" /> : "View Results"}
                  </ShcnButton>
                ) : (
                  <div className="mt-6 flex flex-col items-center justify-center p-6 bg-slate-100 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                    <div className="w-12 h-12 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center mb-3">
                      <Lock className="text-slate-500" size={24} />
                    </div>
                    <h3 className="font-bold text-lg mb-1 text-slate-900 dark:text-slate-100">Results Locked</h3>
                    <p className="text-sm text-slate-500 text-center max-w-sm">
                      Your exam has been graded, but the instructor has set the results to be released {exam.resultReleaseAt ? `on ${format(new Date(exam.resultReleaseAt), 'PPP')}` : 'later'}.
                    </p>
                  </div>
                )}
             </div>
           ) : (
             <div className="flex flex-col items-center space-y-4 w-full max-w-md">
               {exam.requiresAccessCode && (
                 <div className="w-full flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-200">
                   <Lock size={18} className="mt-0.5 shrink-0" />
                   <p className="text-sm font-medium leading-relaxed">
                     <strong>Supervised exam.</strong> You&apos;ll need your student code and the exam&apos;s one-time code.{" "}
                     <strong>Ask your admin or invigilator for the code.</strong>
                   </p>
                 </div>
               )}
               <div className="flex flex-col sm:flex-row items-center gap-3 w-full justify-center">
                 <ShcnButton 
                   size="lg" 
                   className="h-16 px-10 sm:px-14 text-lg sm:text-xl font-bold rounded-2xl gap-3 shadow-xl shadow-primary/20 transform transition-all active:scale-95 w-full sm:w-auto"
                   disabled={!isAvailable || startAttemptMutation.isPending}
                   onClick={handleStartAction}
                 >
                    {startAttemptMutation.isPending ? (
                      <Loader2 className="animate-spin" />
                    ) : isEnded ? (
                      <><Clock /> Exam Ended</>
                    ) : !isStarted ? (
                      <><Clock /> Exam Starting Soon</>
                    ) : (
                      <><PlayCircle /> {attempt?.status === "IN_PROGRESS" ? "Continue Exam" : "Start Exam"}</>
                    )}
                 </ShcnButton>

                 {/* Check Again Button - Only shown when exam is not available to start */}
                 {!isAvailable && (
                   <ShcnButton
                     variant="outline"
                     size="lg"
                     className="h-16 px-6 rounded-2xl font-bold border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 gap-2 w-full sm:w-auto"
                     onClick={handleCheckAgain}
                     disabled={isCheckingAgain || isFetchingExam}
                   >
                     <RefreshCw size={18} className={isCheckingAgain || isFetchingExam ? "animate-spin text-primary" : "text-slate-600 dark:text-slate-300"} />
                     <span>{isCheckingAgain || isFetchingExam ? "Checking..." : "Check Again"}</span>
                   </ShcnButton>
                 )}
               </div>

               <p className="text-slate-500 text-sm italic text-center">
                 {attempt?.status === "IN_PROGRESS" 
                    ? "Click to resume your active examination session." 
                    : !isAvailable
                    ? "This exam is currently not open. Use 'Check Again' to refresh its status."
                    : "Clicking start will begin your official examination attempt."}
               </p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
