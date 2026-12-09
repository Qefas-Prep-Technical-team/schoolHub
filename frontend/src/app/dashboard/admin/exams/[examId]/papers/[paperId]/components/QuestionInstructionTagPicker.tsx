"use client";

import React, { useMemo } from "react";
import { Check, Tag } from "lucide-react";
import LaTeXRenderer from "@/components/ui/LaTeXRenderer";
import {
  getInstructionColorStyle,
  parsePaperInstructions,
} from "@/lib/exams/paperInstructions";
import { cn } from "@/lib/utils";

interface QuestionInstructionTagPickerProps {
  rawInstructions?: string | null;
  selectedTagIds: string[];
  onChange: (nextTagIds: string[]) => void;
}

export default function QuestionInstructionTagPicker({
  rawInstructions,
  selectedTagIds,
  onChange,
}: QuestionInstructionTagPickerProps) {
  const parsed = useMemo(
    () => parsePaperInstructions(rawInstructions),
    [rawInstructions]
  );

  const toggleTag = (tagId: string) => {
    if (selectedTagIds.includes(tagId)) {
      onChange(selectedTagIds.filter((id) => id !== tagId));
    } else {
      onChange([...selectedTagIds, tagId]);
    }
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Tag size={12} className="text-primary" />
          <span>Instruction Color Tags</span>
        </label>
        {selectedTagIds.length > 0 && (
          <span className="text-[10px] font-bold text-primary">
            {selectedTagIds.length} linked
          </span>
        )}
      </div>

      {parsed.tags.length === 0 ? (
        <p className="text-xs text-slate-400 italic">
          No color-tagged instructions yet. Create them in the <strong>Instruction</strong> tab to link them here.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {parsed.tags.map((tag) => {
            const style = getInstructionColorStyle(tag.color);
            const isSelected = selectedTagIds.includes(tag.id);

            return (
              <div key={tag.id} className="relative group/tag">
                <button
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                    isSelected
                      ? style.badge
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
                  )}
                >
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", style.dot)} />
                  <span>{tag.label}</span>
                  {isSelected && <Check size={12} strokeWidth={3} className="shrink-0" />}
                </button>

                {/* Hover Instruction Popup */}
                <div className="pointer-events-none opacity-0 group-hover/tag:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-2 z-50 w-72 sm:w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", style.dot)} />
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                      {tag.label}
                    </span>
                  </div>
                  {tag.content ? (
                    <div className="text-xs text-slate-600 dark:text-slate-300 max-h-40 overflow-y-auto">
                      <LaTeXRenderer content={tag.content} />
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No instruction text set.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

