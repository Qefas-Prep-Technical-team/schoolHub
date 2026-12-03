"use client";

import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, Link as LinkIcon, FileText, CheckCircle2 } from "lucide-react";
import { useSubjectPapers, useLinkPaperToExam } from "@/lib/api/hooks/useExams";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { groupByDate } from "@/lib/utils/dateSectioning";
import { AddExistingPaperCard } from "./AddExistingPaperCard";

interface AddExistingPaperModalProps {
  examId: string;
  trigger?: React.ReactNode;
}

type PaperStatusFilter = "ALL" | "PUBLISHED" | "APPROVED" | "DRAFT";

export default function AddExistingPaperModal({
  examId,
  trigger,
}: AddExistingPaperModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaperStatusFilter>("ALL");
  const [open, setOpen] = useState(false);
  const [justLinkedIds, setJustLinkedIds] = useState<string[]>([]);
  const [linkingPaperId, setLinkingPaperId] = useState<string | null>(null);

  const { userType } = useAuthStore();
  const isTeacher = userType === "TEACHER";

  const { data: papers = [], isLoading } = useSubjectPapers({
    unlinkedOnly: false,
  });
  const linkMutation = useLinkPaperToExam();

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setJustLinkedIds([]);
      setLinkingPaperId(null);
    }
  };

  const filteredPapers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return papers
      .filter((p) => {
        const alreadyLinkedBefore = p.exams?.some((link) => link.examId === examId);
        const linkedInSession = justLinkedIds.includes(p.id);
        // Hide papers that were already linked before opening this modal,
        // but keep papers linked during this session visible with a "Linked" badge
        if (alreadyLinkedBefore && !linkedInSession) return false;
        if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
        if (!query) return true;

        return (
          Boolean(p.title?.toLowerCase().includes(query)) ||
          Boolean(p.subject?.name?.toLowerCase().includes(query)) ||
          Boolean(p.teacher?.name?.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      });
  }, [papers, examId, searchTerm, statusFilter, justLinkedIds]);

  const dateSections = useMemo(
    () => groupByDate(filteredPapers, (paper) => paper.createdAt),
    [filteredPapers]
  );

  const handleLink = async (paperId: string) => {
    setLinkingPaperId(paperId);
    try {
      await linkMutation.mutateAsync({ paperId, examId });
      setJustLinkedIds((prev) => (prev.includes(paperId) ? prev : [...prev, paperId]));
    } finally {
      setLinkingPaperId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" className="gap-2">
            <LinkIcon className="h-4 w-4" />
            Add Existing Paper
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="w-[95vw] max-w-5xl sm:max-w-4xl lg:max-w-5xl max-h-[88vh] flex flex-col p-0 overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`h-10 w-10 rounded-2xl flex items-center justify-center text-white shadow-sm ${
                  isTeacher ? "bg-emerald-600" : "bg-indigo-600"
                }`}
              >
                <LinkIcon className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  Link Existing Subject Paper
                </DialogTitle>
                <DialogDescription className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Browse available subject papers grouped by creation date and link them into this exam.
                </DialogDescription>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
              {filteredPapers.length}{" "}
              {filteredPapers.length === 1 ? "paper available" : "papers available"}
            </span>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by paper title, subject, or teacher..."
                className="pl-10 h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start sm:self-auto">
              {(["ALL", "PUBLISHED", "APPROVED", "DRAFT"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    statusFilter === status
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {status === "ALL"
                    ? "All"
                    : status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable Date-Sectioned Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-5 min-h-[340px]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
              <p className="text-sm font-medium text-slate-500 mt-3">
                Loading subject papers...
              </p>
            </div>
          ) : dateSections.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
              <FileText className="h-11 w-11 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <p className="text-slate-700 dark:text-slate-200 font-bold text-sm">
                No unlinked subject papers found
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">
                Try clearing your search or status filter to see more papers.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {dateSections.map((section) => (
                <div key={section.label} className="space-y-3">
                  {/* Date Section Header (date_sectioning_display pattern) */}
                  <div className="flex items-center gap-2.5 px-1 py-1">
                    <div
                      className={`size-2 rounded-full ${
                        isTeacher ? "bg-emerald-500" : "bg-indigo-500"
                      }`}
                    />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {section.label}
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
                      {section.items.length}{" "}
                      {section.items.length === 1 ? "paper" : "papers"}
                    </span>
                  </div>

                  {/* Responsive Card Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {section.items.map((paper) => {
                      const isLinked =
                        justLinkedIds.includes(paper.id) ||
                        Boolean(paper.exams?.some((link) => link.examId === examId));
                      return (
                        <AddExistingPaperCard
                          key={paper.id}
                          paper={paper}
                          isTeacher={isTeacher}
                          isLinked={isLinked}
                          isLinking={linkingPaperId === paper.id}
                          disabled={linkingPaperId !== null}
                          onLink={handleLink}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Footer so user can link multiple papers and close when ready */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {justLinkedIds.length > 0 ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>
                  {justLinkedIds.length}{" "}
                  {justLinkedIds.length === 1 ? "paper" : "papers"} linked — you can keep linking more or click Done.
                </span>
              </>
            ) : (
              <span>Click &ldquo;Link Paper&rdquo; on any card to attach it to this exam.</span>
            )}
          </div>
          <Button
            type="button"
            onClick={() => handleOpenChange(false)}
            className={`rounded-xl px-5 h-9 text-xs font-bold text-white cursor-pointer ${
              isTeacher
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {justLinkedIds.length > 0 ? `Done (${justLinkedIds.length} Linked)` : "Close"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
