"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Sigma,
  Trash2,
  X,
} from "lucide-react";
import VideoPlayer from "@/components/ui/VideoPlayer";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import {
  getTutorialSlug,
  resolveTutorialThumbnail,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import { getConsoleRoleBadge } from "./tutorialEditorUtils";

interface TutorialPreviewModalProps {
  tutorial: TutorialItem | null;
  onClose: () => void;
}

export function TutorialPreviewModal({
  tutorial,
  onClose,
}: TutorialPreviewModalProps) {
  if (!tutorial) return null;
  const slug = getTutorialSlug(tutorial);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${getConsoleRoleBadge(
                  tutorial.role
                )}`}
              >
                {tutorial.role}
              </span>
              <code className="text-[11px] font-mono text-slate-400 truncate">
                /tutorials/{slug}
              </code>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1.5">
              {tutorial.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          <div className="rounded-2xl overflow-hidden shadow-xl border border-slate-200 dark:border-slate-800">
            <VideoPlayer
              videoUrl={tutorial.videoUrl}
              title={tutorial.title}
              poster={resolveTutorialThumbnail(tutorial)}
              variant="cinema"
            />
          </div>

          {tutorial.richTextGuide && (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Sigma size={14} />
                <span>Written Documentation</span>
              </h4>
              <LaTeXRenderer content={tutorial.richTextGuide} forceMarkdown={true} />
            </div>
          )}

          {tutorial.steps.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Step-by-Step Checklist
              </h4>
              <div className="space-y-2.5">
                {tutorial.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs flex items-start gap-3"
                  >
                    <div className="size-6 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {step.title}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {step.description}
                      </p>
                      {step.tips && (
                        <p className="text-amber-600 dark:text-amber-400 font-medium">
                          <strong>Pro Tip:</strong> {step.tips}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <Link
            href={`/tutorials/${slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ExternalLink size={14} />
            <span>Open Public Page</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteTutorialModalProps {
  target: { id: string; title: string } | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteTutorialModal({
  target,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteTutorialModalProps) {
  if (!target) return null;

  return (
    <div
      onClick={() => !isDeleting && onCancel()}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-rose-200/90 dark:border-rose-500/30 p-6 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200"
      >
        <button
          type="button"
          onClick={() => !isDeleting && onCancel()}
          className="absolute top-4 right-4 size-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>

        <div className="text-center space-y-3 pt-1">
          <div className="size-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <Trash2 size={24} />
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Delete Tutorial?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Permanently remove{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                &ldquo;{target.title}&rdquo;
              </span>{" "}
              from the database?
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            This immediately removes the video guide and its public URL from the tutorials library.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/25 flex items-center justify-center gap-1.5 transition-all disabled:opacity-75 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 size={14} />
                <span>Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

