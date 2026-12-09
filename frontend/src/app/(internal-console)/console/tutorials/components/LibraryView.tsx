"use client";

import React, { useMemo, useState } from "react";
import { Plus, RotateCcw, Search, Video, X } from "lucide-react";
import {
  getTutorialSection,
  type TutorialItem,
  type UserRoleCategory,
} from "@/lib/tutorials/tutorialData";
import ConsoleTutorialCard from "./ConsoleTutorialCard";

const ROLE_FILTERS: { id: UserRoleCategory | "ANY"; label: string }[] = [
  { id: "ANY", label: "Any role" },
  { id: "ALL", label: "All-roles only" },
  { id: "ADMIN", label: "Admin" },
  { id: "TEACHER", label: "Teacher" },
  { id: "STUDENT", label: "Student" },
  { id: "PARENT", label: "Parent" },
];

const STATUS_FILTERS = [
  { id: "any", label: "Any status" },
  { id: "published", label: "Published" },
  { id: "draft", label: "Drafts" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["id"];

interface LibraryViewProps {
  tutorials: TutorialItem[];
  isLoading: boolean;
  onCreate: () => void;
  onPreview: (item: TutorialItem) => void;
  onEdit: (item: TutorialItem) => void;
  onDelete: (item: TutorialItem) => void;
}

/** Flat, searchable grid of every tutorial, for finding one without knowing its section. */
export default function LibraryView({
  tutorials,
  isLoading,
  onCreate,
  onPreview,
  onEdit,
  onDelete,
}: LibraryViewProps) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<UserRoleCategory | "ANY">("ANY");
  const [status, setStatus] = useState<StatusFilter>("any");

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return tutorials
      .filter((item) => {
        if (role !== "ANY" && item.role !== role) return false;
        if (status === "published" && !item.isPublished) return false;
        if (status === "draft" && item.isPublished) return false;
        if (!q) return true;
        const section = getTutorialSection(item)?.label ?? "";
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.slug.toLowerCase().includes(q) ||
          section.toLowerCase().includes(q) ||
          item.keyTakeaways.some((k) => k.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [tutorials, query, role, status]);

  const hasFilters = Boolean(query.trim()) || role !== "ANY" || status !== "any";
  const resetFilters = () => {
    setQuery("");
    setRole("ANY");
    setStatus("any");
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, slug, section or topic..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRoleCategory | "ANY")}
            aria-label="Filter by role"
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {ROLE_FILTERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            aria-label="Filter by status"
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
              <div className="p-5 space-y-3">
                <div className="h-3.5 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="size-14 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4">
            <Video size={26} />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {tutorials.length === 0 ? "No tutorials yet" : "No tutorials match your filters"}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
            {tutorials.length === 0
              ? "Pick a role tab and use “Upload video” on a section, or create one here."
              : "Try a different keyword or reset the filters."}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 cursor-pointer"
            >
              <Plus size={15} />
              <span>Create tutorial</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <ConsoleTutorialCard
              key={item.id}
              item={item}
              onPreview={onPreview}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
