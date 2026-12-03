"use client";

import React from "react";
import { Sparkles, Clock, ShieldCheck, School } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStudentActiveExamDay } from "@/lib/api/hooks/useDeviceVerification";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ExamDayNavBadge() {
  const { userType, isAuthenticated } = useAuthStore();
  const isStudent = isAuthenticated && userType === "STUDENT";
  const { data } = useStudentActiveExamDay(isStudent);

  const examDay = data?.active ? data.examDay : null;
  if (!examDay || new Date(examDay.endsAt).getTime() <= Date.now()) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={`Exam Day Bypass Active: ${examDay.title}`}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border border-emerald-300 dark:border-emerald-700/80 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all shadow-sm cursor-pointer shrink-0"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[11px] font-extrabold uppercase tracking-wider whitespace-nowrap">
            <span className="hidden md:inline">Exam Day Bypass</span>
            <span className="md:hidden">Exam Day</span>
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side="bottom"
        align="end"
        sideOffset={10}
        className="w-72 rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl p-4 shadow-2xl z-50"
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                Verification Bypass Active
              </span>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 leading-snug">
                {examDay.title}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold">
              <School className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">
                {examDay.schoolName}
                {examDay.className ? ` • ${examDay.className}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <Clock className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              <span>
                Active {formatTime(examDay.startsAt)} – {formatTime(examDay.endsAt)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Your school has enabled Exam Day mode. Device OTP and 2FA checks are bypassed during this exam period.
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

