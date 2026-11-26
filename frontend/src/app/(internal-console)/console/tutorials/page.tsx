"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Search, Video, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  TutorialItem,
  UserRoleCategory,
  fetchTutorialsFromDatabase,
  upsertSingleTutorialToDatabase,
  deleteTutorialFromDatabase,
} from "@/lib/tutorials/tutorialData";
import ConsoleTutorialsHeader from "./components/ConsoleTutorialsHeader";
import ConsoleTutorialCard from "./components/ConsoleTutorialCard";
import ConsoleTutorialEditor from "./components/ConsoleTutorialEditor";
import {
  DeleteTutorialModal,
  TutorialPreviewModal,
} from "./components/ConsoleTutorialModals";

const ROLE_FILTERS: { id: UserRoleCategory; label: string }[] = [
  { id: "ALL", label: "All Roles" },
  { id: "ADMIN", label: "Admin" },
  { id: "TEACHER", label: "Teacher" },
  { id: "STUDENT", label: "Student" },
  { id: "PARENT", label: "Parent" },
];

export default function ConsoleTutorialsPage() {
  const [tutorials, setTutorials] = useState<TutorialItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRoleCategory>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Studio view & modal state
  const [isEditing, setIsEditing] = useState(false);
  const [editingTutorial, setEditingTutorial] = useState<TutorialItem | null>(null);
  const [previewTutorial, setPreviewTutorial] = useState<TutorialItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    fetchTutorialsFromDatabase()
      .then((dbData) => {
        if (isMounted) {
          setTutorials(Array.isArray(dbData) ? dbData : []);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch tutorials from database:", err);
        if (isMounted) {
          setTutorials([]);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoaded(true);
        }
      });

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<TutorialItem[]>;
      if (Array.isArray(customEvent.detail)) {
        setTutorials(customEvent.detail);
      }
    };
    window.addEventListener("qefas_tutorials_updated", handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("qefas_tutorials_updated", handleUpdate);
    };
  }, []);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    tutorials.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [tutorials]);

  const filteredTutorials = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return tutorials.filter((item) => {
      const matchesRole =
        selectedRole === "ALL" || item.role === "ALL" || item.role === selectedRole;
      const matchesCategory =
        selectedCategory === "ALL" || item.category === selectedCategory;
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query) ||
        (item.slug && item.slug.toLowerCase().includes(query)) ||
        item.keyTakeaways.some((k) => k.toLowerCase().includes(query));
      return matchesRole && matchesCategory && matchesSearch;
    });
  }, [tutorials, selectedRole, selectedCategory, searchQuery]);

  const handleStartCreate = () => {
    setEditingTutorial(null);
    setIsEditing(true);
  };

  const handleStartEdit = (item: TutorialItem) => {
    setEditingTutorial(item);
    setIsEditing(true);
  };

  const handleSaveTutorial = async (payload: TutorialItem) => {
    setIsSaving(true);
    try {
      const updated = await upsertSingleTutorialToDatabase(payload);
      setTutorials(updated);
      toast.success(
        editingTutorial
          ? "Tutorial updated in database!"
          : "New tutorial published to database!"
      );
      setIsEditing(false);
      setEditingTutorial(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save tutorial to database.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const updated = await deleteTutorialFromDatabase(deleteTarget.id);
      setTutorials(updated);
      toast.success(`Deleted "${deleteTarget.title}" from database`);
      setDeleteTarget(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to delete tutorial.";
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    selectedRole !== "ALL" ||
    selectedCategory !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedRole("ALL");
    setSelectedCategory("ALL");
  };

  return (
    <div className="space-y-6 pb-16">
      <ConsoleTutorialsHeader
        tutorials={tutorials}
        isEditing={isEditing}
        selectedRole={selectedRole}
        onSelectRole={setSelectedRole}
        onStartCreate={handleStartCreate}
        onExitEditor={() => {
          setIsEditing(false);
          setEditingTutorial(null);
        }}
      />

      {isEditing ? (
        <ConsoleTutorialEditor
          key={editingTutorial?.id ?? "new-tutorial"}
          initialTutorial={editingTutorial}
          isSaving={isSaving}
          onCancel={() => {
            setIsEditing(false);
            setEditingTutorial(null);
          }}
          onSave={handleSaveTutorial}
        />
      ) : (
        <div className="space-y-5">
          {/* Search & Filter Toolbar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, slug, or topic..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {ROLE_FILTERS.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRole(role.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      selectedRole === role.id
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {role.label}
                  </button>
                ))}
              </div>

              {availableCategories.length > 0 && (
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">All Categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}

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

          {/* Directory Grid */}
          {!isLoaded ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((skeleton) => (
                <div
                  key={skeleton}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse"
                >
                  <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
                  <div className="p-5 space-y-3">
                    <div className="h-3.5 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
                    <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3.5 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTutorials.length === 0 ? (
            <div className="py-16 px-6 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="size-14 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4">
                <Video size={26} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {tutorials.length === 0
                  ? "No tutorials in database yet"
                  : "No tutorials match your filters"}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
                {tutorials.length === 0
                  ? "Create your first video walkthrough or written guide to publish it directly to the public tutorials library."
                  : "Try a different keyword or reset the active role and category filters."}
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartCreate}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Create Tutorial</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredTutorials.map((item) => (
                <ConsoleTutorialCard
                  key={item.id}
                  item={item}
                  onPreview={setPreviewTutorial}
                  onEdit={handleStartEdit}
                  onDelete={(target) =>
                    setDeleteTarget({ id: target.id, title: target.title })
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      <TutorialPreviewModal
        tutorial={previewTutorial}
        onClose={() => setPreviewTutorial(null)}
      />

      <DeleteTutorialModal
        target={deleteTarget}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
