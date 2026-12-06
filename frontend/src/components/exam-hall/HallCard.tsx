"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { ArrowLeft, KeyRound } from "lucide-react";

/**
 * Frame for Exam Hall Mode screens, matching the student login portal (/login/student):
 * illustration on the left, one rounded card on the right. No links into the site except an
 * optional back link on the entry screen.
 */
export function HallCard({
  title,
  subtitle,
  children,
  showReminder = true,
  backHref,
  backLabel = "Back to Student Login",
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  showReminder?: boolean;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="relative flex min-h-screen w-full bg-rose-50 dark:bg-slate-950 transition-colors duration-500 overflow-hidden">
      {/* Illustration (same as the student login portal) */}
      <div className="absolute inset-0 hidden md:block w-[55%] lg:w-[60%]">
        <div className="relative w-full h-full min-h-screen">
          <div
            className="absolute inset-0 z-0 bg-center bg-no-repeat bg-cover"
            style={{ backgroundImage: 'url("/images/messimo_style_3d_student_rose.png")' }}
          />
          <div className="absolute inset-0 bg-rose-900/5 dark:bg-black/40 mix-blend-multiply pointer-events-none transition-colors duration-500" />
        </div>
      </div>

      <div className="relative z-10 w-full flex">
        <div className="hidden md:block md:w-[55%] lg:w-[60%]" />

        <div className="w-full md:w-[45%] lg:w-[40%] min-h-screen flex flex-col justify-center items-center px-3.5 sm:px-8 lg:px-12 py-8 sm:py-12 bg-white/40 dark:bg-slate-950/80 md:bg-transparent md:dark:bg-transparent backdrop-blur-sm md:backdrop-blur-none">
          {backHref ? (
            <div className="w-full max-w-[550px] mb-6 sm:mb-8">
              <Link
                href={backHref}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800 px-3.5 py-2 rounded-full w-max shadow-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{backLabel}</span>
              </Link>
            </div>
          ) : null}

          <div className="w-full max-w-[550px] bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] dark:shadow-none dark:border dark:border-slate-800 p-5 sm:p-10 md:p-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="text-center mb-6 sm:mb-8 flex flex-col items-center">
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <div className="w-7 h-7 rounded-xl bg-rose-500 flex items-center justify-center text-white font-black text-xs shadow-md shadow-rose-500/30">
                  Q
                </div>
                <span className="text-base sm:text-lg font-black text-slate-800 dark:text-white tracking-tight">Qefas Hub</span>
                <span className="ml-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                  Exam mode
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">{title}</h1>
              {subtitle ? (
                <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">{subtitle}</div>
              ) : null}
            </div>

            {children}

            {showReminder ? (
              <div className="mt-8 sm:mt-10 pt-6 border-t border-slate-100 dark:border-slate-800">
                <CodeReminder />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CodeReminder({ className = "" }: { className?: string }) {
  return (
    <div
      className={`w-full flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-200 ${className}`}
    >
      <KeyRound className="h-5 w-5 mt-0.5 shrink-0" />
      <p className="text-xs sm:text-sm font-medium leading-relaxed">
        Ask your admin or invigilator for the exam&apos;s one-time code.
      </p>
    </div>
  );
}

export function HallMessage({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  const styles =
    tone === "error"
      ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300"
      : tone === "success"
        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300"
        : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300";
  return <div className={`rounded-2xl border px-4 py-3 text-sm font-medium ${styles}`}>{children}</div>;
}

/** Primary pill button, same as the student login "Login" button. */
export const hallButtonClass =
  "flex h-12 sm:h-14 w-full items-center justify-center gap-2 rounded-full bg-rose-600 text-sm font-bold text-white shadow-lg shadow-rose-600/20 transition-all duration-300 hover:bg-rose-700 active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-rose-600/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

/** Pill input, same as the student login fields. */
export const hallInputClass =
  "flex w-full rounded-full border border-slate-200 dark:border-slate-800 bg-transparent text-slate-900 dark:text-white h-12 sm:h-14 px-5 sm:px-6 text-sm focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 outline-none transition-all duration-300 font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500";
