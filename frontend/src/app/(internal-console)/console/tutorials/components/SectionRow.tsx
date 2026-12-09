"use client";

import React from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ChevronDown, ChevronRight, Upload } from "lucide-react";
import type { RoleSection } from "@/lib/navigation/roleSections";
import type { TutorialItem } from "@/lib/tutorials/tutorialData";
import SectionTutorialItem from "./SectionTutorialItem";

export interface SectionRowActions {
  onUpload: (sectionKey: string) => void;
  onPreview: (item: TutorialItem) => void;
  onEdit: (item: TutorialItem) => void;
  onTogglePublish: (item: TutorialItem) => void;
  onMove: (item: TutorialItem, sectionKey: string) => void;
  onDelete: (item: TutorialItem) => void;
  onReorder: (sectionKey: string, orderedIds: string[]) => void;
}

interface SectionRowProps extends SectionRowActions {
  section: RoleSection;
  tutorials: TutorialItem[];
  moveTargets: RoleSection[];
  isExpanded: boolean;
  isBusy: boolean;
  onToggle: () => void;
}

export default function SectionRow({
  section,
  tutorials,
  moveTargets,
  isExpanded,
  isBusy,
  onToggle,
  onUpload,
  onReorder,
  ...itemActions
}: SectionRowProps) {
  const Icon = section.icon;
  const published = tutorials.filter((t) => t.isPublished).length;
  const drafts = tutorials.length - published;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = tutorials.map((t) => t.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(section.key, arrayMove(ids, from, to));
  };

  return (
    <div
      id={`section-${section.key}`}
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
        >
          {isExpanded ? (
            <ChevronDown size={16} className="text-slate-400 shrink-0" />
          ) : (
            <ChevronRight size={16} className="text-slate-400 shrink-0" />
          )}
          <span className="size-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Icon size={15} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">{section.label}</span>
            <span className="block text-[11px] text-slate-400 truncate">
              {section.href ?? "Shown before the dashboard sections"}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            title="Published videos"
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
              published > 0
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
            }`}
          >
            {published} live
          </span>
          {drafts > 0 && (
            <span
              title="Draft videos"
              className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {drafts} draft{drafts === 1 ? "" : "s"}
            </span>
          )}
          <button
            type="button"
            onClick={() => onUpload(section.key)}
            className="inline-flex items-center gap-1.5 ml-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer"
          >
            <Upload size={13} />
            <span className="hidden sm:inline">Upload video</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4">
          {tutorials.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3 px-1">
              No videos in this section yet. It stays hidden on the public library until one is published.
            </p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={tutorials.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <ul className="space-y-2">
                  {tutorials.map((item) => (
                    <SectionTutorialItem
                      key={item.id}
                      item={item}
                      moveTargets={moveTargets}
                      isBusy={isBusy}
                      {...itemActions}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </div>
      )}
    </div>
  );
}
