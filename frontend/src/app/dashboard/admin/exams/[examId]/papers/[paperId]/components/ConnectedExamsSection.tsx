"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { examService } from "@/lib/api/services/examService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "react-toastify";
import {
  Check,
  Edit2,
  Globe,
  Layers,
  Loader2,
  Unlink,
  X,
  EyeOff,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ConnectedExamSummary {
  id: string;
  title: string;
  category?: string;
  mode?: string;
  status?: string;
  scope?: string;
  term?: string | null;
  class?: { id?: string; name?: string; section?: string | null } | null;
  session?: { id?: string; name?: string } | null;
}

export interface ConnectedExamLink {
  examId?: string;
  exam?: ConnectedExamSummary;
}

interface ConnectedExamsSectionProps {
  paperId: string;
  paperStatus?: string;
  linkedExams: ConnectedExamLink[];
  currentExamId?: string;
  onDetachedExam?: (detachedExamId: string, remainingExamIds: string[]) => void;
}

const SINGLE_PAPER_CATEGORIES = new Set(["QUIZ", "CA", "ASSIGNMENT"]);

const getCategoryBadgeClass = (category?: string) => {
  switch (category) {
    case "CA":
      return "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20";
    case "QUIZ":
      return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/20";
    case "ASSIGNMENT":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20";
    default:
      return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20";
  }
};

export default function ConnectedExamsSection({
  paperId,
  paperStatus,
  linkedExams,
  currentExamId,
  onDetachedExam,
}: ConnectedExamsSectionProps) {
  const queryClient = useQueryClient();
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDetachExamId, setConfirmDetachExamId] = useState<string | null>(null);
  const [activeActionExamId, setActiveActionExamId] = useState<string | null>(null);

  const examsList: ConnectedExamSummary[] = (linkedExams || [])
    .map((link) => link?.exam)
    .filter((ex): ex is ConnectedExamSummary => Boolean(ex && ex.id));

  const invalidateRelated = (targetExamId: string) => {
    queryClient.invalidateQueries({ queryKey: ["paper", paperId] });
    queryClient.invalidateQueries({ queryKey: ["exam", targetExamId] });
    queryClient.invalidateQueries({ queryKey: ["exam-papers", targetExamId] });
    queryClient.invalidateQueries({ queryKey: ["exams"] });
    queryClient.invalidateQueries({ queryKey: ["subject-papers"] });
  };

  const renameMutation = useMutation({
    mutationFn: ({ targetExamId, title }: { targetExamId: string; title: string }) =>
      examService.updateExam(targetExamId, { title }),
    onMutate: ({ targetExamId }) => setActiveActionExamId(targetExamId),
    onSuccess: (_data, { targetExamId }) => {
      invalidateRelated(targetExamId);
      setEditingExamId(null);
      toast.success("Assessment name updated.");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to rename assessment";
      toast.error(msg);
    },
    onSettled: () => setActiveActionExamId(null),
  });

  const togglePublishMutation = useMutation({
    mutationFn: ({ targetExamId, shouldPublish }: { targetExamId: string; shouldPublish: boolean }) =>
      shouldPublish ? examService.publishExam(targetExamId) : examService.unpublishExam(targetExamId),
    onMutate: ({ targetExamId }) => setActiveActionExamId(targetExamId),
    onSuccess: (_data, { targetExamId, shouldPublish }) => {
      invalidateRelated(targetExamId);
      toast.success(shouldPublish ? "Assessment published!" : "Assessment unpublished.");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to update assessment publish status";
      toast.error(msg);
    },
    onSettled: () => setActiveActionExamId(null),
  });

  const detachMutation = useMutation({
    mutationFn: (targetExamId: string) => examService.unlinkSubjectPaper(paperId, targetExamId),
    onMutate: (targetExamId) => setActiveActionExamId(targetExamId),
    onSuccess: (_data, targetExamId) => {
      const remainingIds = examsList.filter((e) => e.id !== targetExamId).map((e) => e.id);
      invalidateRelated(targetExamId);
      setConfirmDetachExamId(null);
      toast.success("Subject paper detached from assessment.");
      onDetachedExam?.(targetExamId, remainingIds);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to detach subject paper";
      toast.error(msg);
    },
    onSettled: () => setActiveActionExamId(null),
  });

  const handleStartRename = (exam: ConnectedExamSummary) => {
    setEditingExamId(exam.id);
    setDraftTitle(exam.title || "");
    setConfirmDetachExamId(null);
  };

  const handleSaveRename = (targetExamId: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed.length < 3) {
      toast.error("Name must be at least 3 characters.");
      return;
    }
    renameMutation.mutate({ targetExamId, title: trimmed });
  };

  if (examsList.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-8 text-center space-y-2">
        <div className="mx-auto h-10 w-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
          <Layers size={18} />
        </div>
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Standalone Subject Paper
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          This subject paper is not currently attached to any Exam, CA, or Quiz.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 px-4 py-3">
        <div className="space-y-0.5">
          <p className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Connected Exams &amp; Assessments ({examsList.length})
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {examsList.length > 1
              ? "Attached to multiple assessments. Use the page Publish button to publish this paper alone, and control each exam or CA individually below."
              : "Manage the connected assessment name, publish status, or detach this paper from it."}
          </p>
        </div>
        {paperStatus !== "PUBLISHED" && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-2.5 py-1 rounded-full">
            <AlertCircle size={12} />
            Paper is Draft
          </span>
        )}
      </div>

      <div className="space-y-3">
        {examsList.map((exam) => {
          const isSinglePaperAssessment =
            SINGLE_PAPER_CATEGORIES.has(exam.category || "") ||
            exam.mode === "SINGLE_SUBJECT";
          const isPublished = exam.status === "PUBLISHED";
          const isEditing = editingExamId === exam.id;
          const isConfirmingDetach = confirmDetachExamId === exam.id;
          const isBusy = activeActionExamId === exam.id;
          const isCurrent = currentExamId === exam.id;

          return (
            <div
              key={exam.id}
              className={cn(
                "rounded-2xl border p-4 transition-all space-y-3",
                isCurrent
                  ? "border-primary/40 bg-primary/[0.03] dark:bg-primary/[0.06]"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              )}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSaveRename(exam.id);
                          } else if (e.key === "Escape") {
                            setEditingExamId(null);
                          }
                        }}
                        placeholder="Assessment name..."
                        className="h-9 rounded-xl text-sm font-semibold"
                        disabled={isBusy}
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSaveRename(exam.id)}
                        disabled={isBusy}
                        className="h-9 rounded-xl px-3 bg-primary text-primary-foreground font-bold shrink-0"
                      >
                        {isBusy && renameMutation.isPending ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingExamId(null)}
                        disabled={isBusy}
                        className="h-9 rounded-xl px-2.5 text-slate-500 shrink-0"
                      >
                        <X size={14} />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {exam.title}
                      </h4>
                      {isCurrent && (
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Current
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={cn(
                        "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border",
                        getCategoryBadgeClass(exam.category)
                      )}
                    >
                      {exam.category || "EXAM"}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {isSinglePaperAssessment ? "Single Paper" : "Multi-Paper"}
                    </span>
                    {isPublished ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                        <Globe size={10} /> Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                        Draft
                      </span>
                    )}
                    {exam.class?.name && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        · {exam.class.name} {exam.class.section || ""}
                      </span>
                    )}
                    {exam.term && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        · {exam.term} Term
                      </span>
                    )}
                  </div>
                </div>

                {/* Action controls */}
                {!isEditing && (
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {isSinglePaperAssessment && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleStartRename(exam)}
                        disabled={isBusy}
                        className="h-8 rounded-xl text-xs font-bold gap-1.5 border-slate-200 dark:border-slate-700"
                      >
                        <Edit2 size={12} />
                        Rename
                      </Button>
                    )}

                    {isPublished ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          togglePublishMutation.mutate({
                            targetExamId: exam.id,
                            shouldPublish: false,
                          })
                        }
                        disabled={isBusy}
                        className="h-8 rounded-xl text-xs font-bold gap-1.5 text-amber-600 border-amber-200 hover:bg-amber-50 dark:border-amber-500/30 dark:text-amber-400 dark:hover:bg-amber-900/20"
                      >
                        {isBusy && togglePublishMutation.isPending ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <EyeOff size={12} />
                        )}
                        Unpublish
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          togglePublishMutation.mutate({
                            targetExamId: exam.id,
                            shouldPublish: true,
                          })
                        }
                        disabled={isBusy || paperStatus !== "PUBLISHED"}
                        title={
                          paperStatus !== "PUBLISHED"
                            ? "Publish the subject paper first before publishing this assessment"
                            : "Publish this assessment for students"
                        }
                        className="h-8 rounded-xl text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                      >
                        {isBusy && togglePublishMutation.isPending ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Globe size={12} />
                        )}
                        Publish
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setConfirmDetachExamId(isConfirmingDetach ? null : exam.id)
                      }
                      disabled={isBusy}
                      className="h-8 rounded-xl text-xs font-bold gap-1.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                    >
                      <Unlink size={12} />
                      Detach
                    </Button>
                  </div>
                )}
              </div>

              {isConfirmingDetach && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                    Detach this subject paper from <span className="font-bold">&ldquo;{exam.title}&rdquo;</span>?
                    The paper will stay intact, and deleting that {exam.category || "exam"} later will not remove this paper.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmDetachExamId(null)}
                      disabled={isBusy}
                      className="h-8 rounded-lg text-xs font-bold"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => detachMutation.mutate(exam.id)}
                      disabled={isBusy}
                      className="h-8 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
                    >
                      {isBusy && detachMutation.isPending ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Unlink size={12} />
                      )}
                      Confirm Detach
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

