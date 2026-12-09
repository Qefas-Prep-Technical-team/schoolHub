"use client";

import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Pencil, PlayCircle, Trash2 } from "lucide-react";
import {
  formatDuration,
  resolveTutorialThumbnail,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import type { RoleSection } from "@/lib/navigation/roleSections";

interface SectionTutorialItemProps {
  item: TutorialItem;
  moveTargets: RoleSection[];
  isBusy: boolean;
  onPreview: (item: TutorialItem) => void;
  onEdit: (item: TutorialItem) => void;
  onTogglePublish: (item: TutorialItem) => void;
  onMove: (item: TutorialItem, sectionKey: string) => void;
  onDelete: (item: TutorialItem) => void;
}

export default function SectionTutorialItem({
  item,
  moveTargets,
  isBusy,
  onPreview,
  onEdit,
  onTogglePublish,
  onMove,
  onDelete,
}: SectionTutorialItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const duration = formatDuration(item.durationSec);
  const localOnlyVideo = /^(blob|data|about):/i.test(item.videoUrl);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-2xl border bg-white dark:bg-slate-900 ${
        isDragging
          ? "border-indigo-400 shadow-lg relative z-10"
          : "border-slate-200/90 dark:border-slate-800"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${item.title}`}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none"
        >
          <GripVertical size={16} />
        </button>

        <button
          type="button"
          onClick={() => onPreview(item)}
          className="relative w-24 aspect-video rounded-lg overflow-hidden bg-slate-900 shrink-0 group cursor-pointer"
          aria-label={`Preview ${item.title}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolveTutorialThumbnail(item)} alt="" className="w-full h-full object-cover opacity-90" />
          <PlayCircle
            size={20}
            className="absolute inset-0 m-auto text-white opacity-80 group-hover:opacity-100"
          />
        </button>

        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{item.title}</p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                item.isPublished
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {item.isPublished ? "Published" : "Draft"}
            </span>
            {item.role === "ALL" && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300">
                All roles
              </span>
            )}
            {item.featured && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                Featured
              </span>
            )}
            {duration && <span className="text-[11px] text-slate-500">{duration}</span>}
            {localOnlyVideo && (
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                Video missing, re-upload it
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap sm:justify-end">
        <select
          value=""
          disabled={isBusy}
          onChange={(e) => e.target.value && onMove(item, e.target.value)}
          aria-label={`Move ${item.title} to another section`}
          className="max-w-[10rem] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Move to…</option>
          {moveTargets
            .filter((section) => section.key !== item.sectionKey)
            .map((section) => (
              <option key={section.key} value={section.key}>
                {section.label}
              </option>
            ))}
        </select>
        <button
          type="button"
          disabled={isBusy || (localOnlyVideo && !item.isPublished)}
          onClick={() => onTogglePublish(item)}
          title={item.isPublished ? "Unpublish" : "Publish"}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold disabled:opacity-40 cursor-pointer ${
            item.isPublished
              ? "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              : "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100"
          }`}
        >
          {item.isPublished ? <EyeOff size={13} /> : <Eye size={13} />}
          <span>{item.isPublished ? "Unpublish" : "Publish"}</span>
        </button>
        <button
          type="button"
          onClick={() => onEdit(item)}
          title="Edit"
          className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          title="Delete"
          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </li>
  );
}
