"use client";

import React from "react";
import { Check, CheckCircle2, Copy, GraduationCap, KeyRound, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CreatedStudentCredentials {
  fullName: string;
  studentCode: string;
  email: string;
  passwordPlaintext: string;
  className?: string;
}

interface StudentCredentialsCardProps {
  credentials: CreatedStudentCredentials;
  copied: boolean;
  onCopy: () => void;
  onDone: () => void;
}

export default function StudentCredentialsCard({
  credentials,
  copied,
  onCopy,
  onDone,
}: StudentCredentialsCardProps) {
  return (
    <div className="space-y-5">
      <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-4 text-emerald-800 dark:text-emerald-300 text-sm space-y-2">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-semibold text-emerald-900 dark:text-emerald-200">
              Student registered successfully!
            </p>
            <p className="text-xs leading-relaxed mt-0.5 text-emerald-700 dark:text-emerald-300/90">
              Share these login details with the student. For security, the temporary password will not be shown again.
            </p>
          </div>
        </div>
        <div className="border-t border-emerald-200/80 dark:border-emerald-800/60 pt-2 text-xs text-emerald-700/90 dark:text-emerald-300/80">
          You can also invite the student from the student profile page to claim their account with their personal email.
        </div>
      </div>

      <div className="space-y-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Full Name
            </span>
          </div>
          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
            {credentials.fullName}
          </span>
        </div>

        {credentials.className && (
          <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Assigned Class
              </span>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
              {credentials.className}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Student Code
          </span>
          <code className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
            {credentials.studentCode}
          </code>
        </div>

        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Login Email
            </span>
          </div>
          <code className="text-xs sm:text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
            {credentials.email}
          </code>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <KeyRound className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Temporary Password
            </span>
          </div>
          <code className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-1 rounded-lg border border-indigo-200/70 dark:border-indigo-500/30">
            {credentials.passwordPlaintext}
          </code>
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={onCopy}
          className="flex-1 h-10 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold gap-2"
        >
          {copied ? (
            <Check className="h-4 w-4 text-emerald-500" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? "Copied!" : "Copy Credentials"}
        </Button>
        <Button
          type="button"
          onClick={onDone}
          className="flex-1 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-600/20"
        >
          Done
        </Button>
      </div>
    </div>
  );
}

