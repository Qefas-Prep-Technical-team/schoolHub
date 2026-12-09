"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  ListChecks,
  Play,
  Sigma,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  formatDuration,
  getTutorialSection,
  getTutorialSlug,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import { getConsoleRoleBadge } from "./tutorialEditorUtils";
import TutorialThumbnailMedia from "@/app/tutorials/components/TutorialThumbnailMedia";

interface ConsoleTutorialCardProps {
  item: TutorialItem;
  onPreview: (item: TutorialItem) => void;
  onEdit: (item: TutorialItem) => void;
  onDelete: (item: TutorialItem) => void;
}

export default function ConsoleTutorialCard({
  item,
  onPreview,
  onEdit,
  onDelete,
}: ConsoleTutorialCardProps) {
  const [copiedSlug, setCopiedSlug] = useState(false);
  const slug = getTutorialSlug(item);
  const publicUrlPath = `/tutorials/${slug}`;

  const handleCopySlug = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(`${window.location.origin}${publicUrlPath}`);
    setCopiedSlug(true);
    toast.success("Public tutorial URL copied!");
    setTimeout(() => setCopiedSlug(false), 2000);
  };

  return (
    <article className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all flex flex-col group">
      {/* 16:9 Media Banner */}
      <div className="relative aspect-video bg-slate-950 overflow-hidden">
        <TutorialThumbnailMedia
          item={item}
          sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
          <span
            className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border backdrop-blur-md ${getConsoleRoleBadge(
              item.role
            )}`}
          >
            {item.role === "ALL" ? "All Roles" : item.role}
          </span>
          {item.featured && (
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/90 text-white flex items-center gap-1 shadow-xs">
              <Sparkles size={10} />
              <span>Featured</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onPreview(item)}
          aria-label={`Preview ${item.title}`}
          className="absolute inset-0 m-auto size-12 rounded-full bg-white/95 text-indigo-600 flex items-center justify-center shadow-lg hover:scale-110 transition-transform cursor-pointer"
        >
          <Play size={18} className="fill-indigo-600 ml-0.5" />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/70 backdrop-blur-md">
            <Clock size={11} />
            {formatDuration(item.durationSec) ?? "--:--"}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-md">
            <ListChecks size={11} />
            {item.steps.length} {item.steps.length === 1 ? "Step" : "Steps"}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-semibold flex-wrap">
            <span>{getTutorialSection(item)?.label ?? item.sectionKey}</span>
            <span>•</span>
            <span className={item.isPublished ? "text-emerald-600 dark:text-emerald-400" : ""}>
              {item.isPublished ? "Published" : "Draft"}
            </span>
            <span>•</span>
            <span>{item.difficulty}</span>
            {item.richTextGuide && (
              <>
                <span>•</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold inline-flex items-center gap-1">
                  <Sigma size={11} />
                  Rich Guide
                </span>
              </>
            )}
          </div>

          <h3 className="font-bold text-base text-slate-900 dark:text-white leading-snug line-clamp-2">
            {item.title}
          </h3>

          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {item.summary}
          </p>

          {/* Content-matching URL Slug Pill */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <code className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 truncate">
              {publicUrlPath}
            </code>
            <button
              type="button"
              onClick={handleCopySlug}
              title="Copy public tutorial link"
              className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0 transition-colors cursor-pointer"
            >
              {copiedSlug ? (
                <Check size={12} className="text-emerald-500" />
              ) : (
                <Copy size={12} />
              )}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPreview(item)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Eye size={13} />
              <span>Preview</span>
            </button>
            <Link
              href={publicUrlPath}
              target="_blank"
              title="Open live public page"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
            >
              <ExternalLink size={13} />
              <span>Live</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(item)}
              title="Edit Tutorial"
              className="size-8 rounded-lg bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-slate-300 hover:text-indigo-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(item)}
              title="Delete Tutorial"
              className="size-8 rounded-lg bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

