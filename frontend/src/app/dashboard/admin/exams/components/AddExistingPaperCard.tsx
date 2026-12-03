"use client";

import React from "react";
import {
  BookOpen,
  Clock,
  HelpCircle,
  Link as LinkIcon,
  Loader2,
  User,
  Award,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SubjectPaper } from "@/lib/api/services/examService";

interface AddExistingPaperCardProps {
  paper: SubjectPaper;
  isTeacher: boolean;
  isLinked: boolean;
  isLinking: boolean;
  disabled: boolean;
  onLink: (paperId: string) => void;
}

function getStatusClasses(status?: string): string {
  switch (status) {
    case "PUBLISHED":
      return "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
    case "APPROVED":
      return "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800";
    case "REVIEW":
      return "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800";
    case "REJECTED":
      return "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800";
    default:
      return "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";
  }
}

export function AddExistingPaperCard({
  paper,
  isTeacher,
  isLinked,
  isLinking,
  disabled,
  onLink,
}: AddExistingPaperCardProps) {
  const questionCount = paper._count?.questions ?? paper.questions?.length ?? 0;
  const title = paper.title || `${paper.subject?.name || "Untitled"} Paper`;

  return (
    <div
      className={`group flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition-all ${
        isLinked
          ? "border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/40 dark:bg-emerald-950/20"
          : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700/80"
      }`}
    >
      <div className="space-y-3">
        {/* Top badges */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 truncate max-w-[65%]">
            <BookOpen className="h-3 w-3 shrink-0" />
            <span className="truncate">{paper.subject?.name || "General Subject"}</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border shrink-0 ${getStatusClasses(
              paper.status
            )}`}
          >
            {paper.status || "DRAFT"}
          </span>
        </div>

        {/* Title */}
        <div>
          <h5
            title={title}
            className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 min-h-[2.5rem]"
          >
            {title}
          </h5>
          {paper.teacher?.name && (
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{paper.teacher.name}</span>
            </p>
          )}
        </div>

        {/* Metadata pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
            <Clock className="h-3 w-3 text-slate-400" />
            {paper.durationMinutes || 0} mins
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
            <HelpCircle className="h-3 w-3 text-slate-400" />
            {questionCount} {questionCount === 1 ? "Q" : "Qs"}
          </span>
          {paper.totalMarks > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <Award className="h-3 w-3 text-amber-500" />
              {paper.totalMarks} pts
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          {paper.createdAt
            ? new Date(paper.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "Saved paper"}
        </span>
        {isLinked ? (
          <span className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Linked
          </span>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={() => onLink(paper.id)}
            disabled={disabled}
            className={`h-8 px-3.5 rounded-xl text-xs font-bold gap-1.5 text-white shadow-sm cursor-pointer ${
              isTeacher
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {isLinking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5" />
            )}
            Link Paper
          </Button>
        )}
      </div>
    </div>
  );
}

