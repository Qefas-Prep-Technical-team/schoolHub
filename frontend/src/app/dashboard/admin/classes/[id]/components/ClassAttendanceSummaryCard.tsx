"use client";

import React from "react";
import { Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface ClassAttendanceSummaryData {
  total: number;
  present: number;
  late: number;
  absent: number;
  excused?: number;
  other?: number;
  sessionsCount?: number;
  hasRecords?: boolean;
  rate: number;
}

interface ClassAttendanceSummaryCardProps {
  summary?: ClassAttendanceSummaryData | null;
  isLoading?: boolean;
  className?: string;
}

export default function ClassAttendanceSummaryCard({
  summary,
  isLoading,
  className = "",
}: ClassAttendanceSummaryCardProps) {
  const total = summary?.total ?? 0;
  const present = summary?.present ?? 0;
  const late = summary?.late ?? 0;
  const absent = summary?.absent ?? 0;
  const excused = summary?.excused ?? 0;
  const other = summary?.other ?? 0;
  const sessionsCount = summary?.sessionsCount ?? 0;
  const hasRecords = total > 0;
  const rate = hasRecords ? Math.round(summary?.rate ?? ((present + late) / total) * 100) : 0;

  const pct = (count: number) => (total > 0 ? (count / total) * 100 : 0);

  const breakdownItems = [
    {
      label: "Present",
      count: present,
      dotClass: "bg-emerald-500",
      pillClass:
        "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/20",
    },
    {
      label: "Late",
      count: late,
      dotClass: "bg-amber-500",
      pillClass:
        "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/20",
    },
    {
      label: "Absent",
      count: absent,
      dotClass: "bg-rose-500",
      pillClass:
        "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/20",
    },
    {
      label: "Excused",
      count: excused,
      dotClass: "bg-sky-500",
      pillClass:
        "bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-500/20",
    },
    ...(other > 0
      ? [
          {
            label: "Other",
            count: other,
            dotClass: "bg-slate-400",
            pillClass:
              "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
          },
        ]
      : []),
  ];

  return (
    <div
      className={`flex flex-col gap-4 rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm ${className}`}
    >
      {isLoading ? (
        <div className="animate-pulse flex flex-col gap-3">
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
          <div className="h-8 bg-slate-300 dark:bg-slate-700 rounded w-1/3" />
          <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full w-full" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-xl" />
            <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-gray-600 dark:text-gray-300 text-base font-medium leading-normal">
                Attendance Summary
              </p>
              <TooltipProvider>
                <Tooltip delayDuration={300}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Attendance summary calculation details"
                      className="text-slate-400 hover:text-indigo-500 transition-colors focus:outline-none"
                    >
                      <Info size={14} className="opacity-75 hover:opacity-100" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    className="max-w-xs p-3 text-xs leading-relaxed bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-200 border-none shadow-xl"
                  >
                    <p>
                      Calculated from all recorded roll calls in this class as{" "}
                      <strong>(Present + Late) &divide; Total Records &times; 100</strong>. Classes
                      with no recorded attendance yet show 0%.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {!hasRecords && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                No records yet
              </span>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div className="text-gray-900 dark:text-white tracking-tight text-3xl font-bold leading-tight tabular-nums">
              {rate}%
            </div>
            {hasRecords && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {total} {total === 1 ? "record" : "records"}
                {sessionsCount > 0
                  ? ` • ${sessionsCount} ${sessionsCount === 1 ? "day" : "days"}`
                  : ""}
              </span>
            )}
          </div>

          {/* Multi-segment distribution bar */}
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {hasRecords && (
              <>
                {present > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${pct(present)}%` }}
                    title={`Present: ${present}`}
                  />
                )}
                {late > 0 && (
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${pct(late)}%` }}
                    title={`Late: ${late}`}
                  />
                )}
                {excused > 0 && (
                  <div
                    className="h-full bg-sky-500 transition-all duration-300"
                    style={{ width: `${pct(excused)}%` }}
                    title={`Excused: ${excused}`}
                  />
                )}
                {absent > 0 && (
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${pct(absent)}%` }}
                    title={`Absent: ${absent}`}
                  />
                )}
                {other > 0 && (
                  <div
                    className="h-full bg-slate-400 transition-all duration-300"
                    style={{ width: `${pct(other)}%` }}
                    title={`Other: ${other}`}
                  />
                )}
              </>
            )}
          </div>

          {/* Breakdown Counts */}
          <div className="grid grid-cols-2 gap-2">
            {breakdownItems.map((item) => (
              <div
                key={item.label}
                className={`flex items-center justify-between px-3 py-1.5 rounded-xl border text-xs font-semibold ${item.pillClass}`}
              >
                <span className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${item.dotClass}`} />
                  {item.label}
                </span>
                <span className="font-bold tabular-nums">{item.count}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

