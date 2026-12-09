"use client";

import React, { useMemo } from "react";
import { FileText, Globe, Sparkles } from "lucide-react";
import { generateTutorialSlug, type TutorialItem } from "@/lib/tutorials/tutorialData";
import {
  ROLE_SECTIONS,
  getAllRoleSections,
  groupRoleSections,
  isDashboardRole,
} from "@/lib/navigation/roleSections";

interface EditorBasicStepProps {
  title: string;
  onTitleChange: (val: string) => void;
  summary: string;
  onSummaryChange: (val: string) => void;
  role: TutorialItem["role"];
  onRoleChange: (val: TutorialItem["role"]) => void;
  sectionKey: string;
  onSectionKeyChange: (val: string) => void;
  difficulty: TutorialItem["difficulty"];
  onDifficultyChange: (val: TutorialItem["difficulty"]) => void;
  featured: boolean;
  onFeaturedChange: (val: boolean) => void;
}

export default function EditorBasicStep({
  title,
  onTitleChange,
  summary,
  onSummaryChange,
  role,
  onRoleChange,
  sectionKey,
  onSectionKeyChange,
  difficulty,
  onDifficultyChange,
  featured,
  onFeaturedChange,
}: EditorBasicStepProps) {
  const previewSlug = title.trim() ? generateTutorialSlug(title) : "your-tutorial-slug";

  // Sections come from the dashboard sidebars; role ALL can use any role's section.
  const sectionGroups = useMemo(
    () =>
      isDashboardRole(role)
        ? groupRoleSections(ROLE_SECTIONS[role])
        : [{ groupKey: "all", group: "Sections across all dashboards", sections: getAllRoleSections() }],
    [role]
  );

  const handleRoleChange = (next: TutorialItem["role"]) => {
    onRoleChange(next);
    const stillValid = isDashboardRole(next)
      ? ROLE_SECTIONS[next].some((section) => section.key === sectionKey)
      : true;
    if (!stillValid) onSectionKeyChange("introduction");
  };

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-6">
      <div>
        <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
          <FileText size={17} className="text-indigo-500" />
          <span>Basic Information</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Give your tutorial a clear title and classification. Its public URL slug updates automatically from the title.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5 md:col-span-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Tutorial Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g. How to Configure Academic Terms & Class Arms"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Globe size={13} className="text-indigo-500 shrink-0" />
            <span>Public URL:</span>
            <code className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold truncate">
              /tutorials/{previewSlug}
            </code>
          </div>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Short Summary *
          </label>
          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => onSummaryChange(e.target.value)}
            placeholder="Briefly explain what readers will accomplish after watching this tutorial..."
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Target Audience *
          </label>
          <select
            value={role}
            onChange={(e) => handleRoleChange(e.target.value as TutorialItem["role"])}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Roles (Everyone)</option>
            <option value="ADMIN">School Admin</option>
            <option value="TEACHER">Teacher</option>
            <option value="STUDENT">Student</option>
            <option value="PARENT">Parent</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Dashboard Section *
          </label>
          <select
            value={sectionKey}
            onChange={(e) => onSectionKeyChange(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {sectionGroups.map((group) => (
              <optgroup key={group.groupKey} label={group.group}>
                {group.sections.map((section) => (
                  <option key={section.key} value={section.key}>
                    {section.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Matches the sidebar link this video explains. The public library groups videos by section.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Difficulty Level
          </label>
          <select
            value={difficulty}
            onChange={(e) => onDifficultyChange(e.target.value as TutorialItem["difficulty"])}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        <label
          htmlFor="featuredToggle"
          className="md:col-span-2 flex items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles size={16} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Feature this tutorial in the Spotlight
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Highlights this guide at the top of the public tutorials library.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            id="featuredToggle"
            checked={featured}
            onChange={(e) => onFeaturedChange(e.target.checked)}
            className="size-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-700"
          />
        </label>
      </div>
    </div>
  );
}

