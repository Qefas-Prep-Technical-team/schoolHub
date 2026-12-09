"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { UploadState } from "./useTutorialUpload";

interface UploadProgressProps {
  state: UploadState;
  label: string;
  onCancel: () => void;
}

/** Progress bar with cancel for one upload; renders nothing when idle. */
export default function UploadProgress({ state, label, onCancel }: UploadProgressProps) {
  if (state.status === "idle") return null;

  if (state.status === "error") {
    return (
      <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
        <span>
          {label} upload failed: {state.error}
        </span>
      </div>
    );
  }

  if (state.status === "done") {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
        <CheckCircle2 size={13} />
        <span>
          {label} uploaded{state.fileName ? `: ${state.fileName}` : ""}
        </span>
      </div>
    );
  }

  const percent = Math.round(state.progress * 100);
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <span className="truncate">
          Uploading {label.toLowerCase()}
          {state.fileName ? ` · ${state.fileName}` : ""}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span>{percent}%</span>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <X size={12} />
            <span>Cancel</span>
          </button>
        </div>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-indigo-600 transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
