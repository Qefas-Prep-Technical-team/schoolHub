"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  ExternalLink,
  GraduationCap,
  Layers,
  Plus,
  Users,
  Video,
} from "lucide-react";
import type { TutorialItem } from "@/lib/tutorials/tutorialData";
import type { DashboardRole } from "@/lib/navigation/roleSections";

/** A role's Sections view, or the flat library of every tutorial. */
export type ConsoleTutorialsView = DashboardRole | "LIBRARY";

interface ConsoleTutorialsHeaderProps {
  tutorials: TutorialItem[];
  isEditing: boolean;
  view: ConsoleTutorialsView;
  onSelectView: (view: ConsoleTutorialsView) => void;
  onStartCreate: () => void;
  onExitEditor: () => void;
}

export default function ConsoleTutorialsHeader({
  tutorials,
  isEditing,
  view,
  onSelectView,
  onStartCreate,
  onExitEditor,
}: ConsoleTutorialsHeaderProps) {
  const forRole = (role: DashboardRole) => tutorials.filter((t) => t.role === role || t.role === "ALL");
  const liveCount = (items: TutorialItem[]) => items.filter((t) => t.isPublished).length;
  const stats: {
    role: ConsoleTutorialsView;
    label: string;
    count: number;
    live: number;
    icon: typeof Layers;
    accent: string;
    activeRing: string;
  }[] = [
    {
      role: "LIBRARY",
      label: "All tutorials",
      count: tutorials.length,
      live: liveCount(tutorials),
      icon: Layers,
      accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15",
      activeRing: "ring-2 ring-indigo-500/40 border-indigo-400 dark:border-indigo-500/60",
    },
    {
      role: "ADMIN",
      label: "School Admins",
      count: forRole("ADMIN").length,
      live: liveCount(forRole("ADMIN")),
      icon: Building2,
      accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15",
      activeRing: "ring-2 ring-blue-500/40 border-blue-400 dark:border-blue-500/60",
    },
    {
      role: "TEACHER",
      label: "Teachers",
      count: forRole("TEACHER").length,
      live: liveCount(forRole("TEACHER")),
      icon: BookOpen,
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15",
      activeRing: "ring-2 ring-emerald-500/40 border-emerald-400 dark:border-emerald-500/60",
    },
    {
      role: "STUDENT",
      label: "Students",
      count: forRole("STUDENT").length,
      live: liveCount(forRole("STUDENT")),
      icon: GraduationCap,
      accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15",
      activeRing: "ring-2 ring-rose-500/40 border-rose-400 dark:border-rose-500/60",
    },
    {
      role: "PARENT",
      label: "Parents",
      count: forRole("PARENT").length,
      live: liveCount(forRole("PARENT")),
      icon: Users,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15",
      activeRing: "ring-2 ring-amber-500/40 border-amber-400 dark:border-amber-500/60",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Studio Header Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="size-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20 shrink-0">
            <Video size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Tutorials Studio
              </h1>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                Database Live
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Publish video walkthroughs, step-by-step checklists, and rich guides directly to the public library.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/tutorials"
            target="_blank"
            className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ExternalLink size={14} />
            <span>View Public Library</span>
          </Link>

          {!isEditing ? (
            <button
              type="button"
              onClick={onStartCreate}
              className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus size={16} />
              <span>New Tutorial</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onExitEditor}
              className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft size={15} />
              <span>Back to Sections</span>
            </button>
          )}
        </div>
      </div>

      {/* Role tabs (Sections view per role) and the flat library; hidden while editing */}
      {!isEditing && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            const isActive = view === stat.role;
            return (
              <button
                key={stat.role}
                type="button"
                onClick={() => onSelectView(stat.role)}
                className={`text-left p-4 rounded-2xl bg-white dark:bg-slate-900 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isActive
                    ? stat.activeRing
                    : "border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                } ${idx === 0 ? "col-span-2 sm:col-span-1" : ""}`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 leading-none">
                    {stat.count}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400 mt-1">
                    {stat.live} live · {stat.count - stat.live} draft
                  </p>
                </div>
                <div
                  className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${stat.accent}`}
                >
                  <Icon size={17} />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

