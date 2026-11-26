"use client";

import React, { useState, useMemo, useEffect } from "react";
import { BookOpen, RotateCcw } from "lucide-react";
import {
  TutorialItem,
  UserRoleCategory,
  fetchTutorialsFromDatabase,
} from "@/lib/tutorials/tutorialData";
import TutorialsHero from "./components/TutorialsHero";
import FeaturedTutorialSpotlight from "./components/FeaturedTutorialSpotlight";
import TutorialCard from "./components/TutorialCard";
import PortalQuickAccess from "./components/PortalQuickAccess";
import { getRoleVisual } from "./components/tutorialTheme";

export default function TutorialsPage() {
  const [tutorials, setTutorials] = useState<TutorialItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRoleCategory>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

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
          setIsLoading(false);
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
    tutorials.forEach((t) => {
      if (t.category) set.add(t.category);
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
        item.category.toLowerCase().includes(query) ||
        item.keyTakeaways.some((k) => k.toLowerCase().includes(query)) ||
        item.steps.some(
          (s) =>
            s.title.toLowerCase().includes(query) ||
            s.description.toLowerCase().includes(query)
        );
      return matchesRole && matchesCategory && matchesSearch;
    });
  }, [tutorials, selectedRole, selectedCategory, searchQuery]);

  const featuredTutorial = useMemo(() => {
    if (searchQuery.trim() || selectedCategory !== "ALL") return null;
    return (
      filteredTutorials.find((t) => t.featured) ||
      (filteredTutorials.length > 1 ? filteredTutorials[0] : null)
    );
  }, [filteredTutorials, searchQuery, selectedCategory]);

  const catalogTutorials = useMemo(() => {
    if (!featuredTutorial) return filteredTutorials;
    return filteredTutorials.filter((t) => t.id !== featuredTutorial.id);
  }, [filteredTutorials, featuredTutorial]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedRole !== "ALL" ||
    selectedCategory !== "ALL";

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedRole("ALL");
    setSelectedCategory("ALL");
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-white font-['Lexend'] overflow-x-hidden pt-28 pb-20 selection:bg-blue-500 selection:text-white">
      {/* Subtle Top Ambient Backdrop */}
      <div className="fixed inset-x-0 top-0 h-[420px] bg-gradient-to-b from-blue-50/80 via-indigo-50/30 to-transparent dark:from-blue-950/25 dark:via-indigo-950/10 dark:to-transparent pointer-events-none z-0" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <TutorialsHero
          tutorials={tutorials}
          selectedRole={selectedRole}
          onSelectRole={setSelectedRole}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          availableCategories={availableCategories}
        />

        {/* Featured Spotlight */}
        {!isLoading && featuredTutorial && (
          <FeaturedTutorialSpotlight tutorial={featuredTutorial} />
        )}

        {/* Catalog Grid Section */}
        {(!featuredTutorial || catalogTutorials.length > 0 || isLoading) && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedRole === "ALL"
                    ? featuredTutorial
                      ? "More Guides"
                      : "Browse All Guides"
                    : `${getRoleVisual(selectedRole).label} Guides`}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {isLoading
                    ? "Loading tutorials from the library..."
                    : `Showing ${filteredTutorials.length} ${
                        filteredTutorials.length === 1 ? "guide" : "guides"
                      }${selectedCategory !== "ALL" ? ` in ${selectedCategory}` : ""}`}
                </p>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Reset filters</span>
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-pulse"
                  >
                    <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
                    <div className="p-6 space-y-3">
                      <div className="h-4 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
                      <div className="h-5 w-4/5 rounded-lg bg-slate-200 dark:bg-slate-800" />
                      <div className="h-4 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredTutorials.length === 0 ? (
              <div className="text-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="size-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
                  <BookOpen size={26} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                  {tutorials.length === 0
                    ? "No tutorials published yet"
                    : "No matching tutorials found"}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
                  {tutorials.length === 0
                    ? "Video walkthroughs and step-by-step documentation will appear here as soon as they are published."
                    : searchQuery
                      ? `We couldn't find any guides matching "${searchQuery}". Try another keyword or clear your filters.`
                      : "There are no guides under this filter combination right now."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
                  >
                    Show All Guides
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {catalogTutorials.map((item, index) => (
                  <TutorialCard key={item.id} item={item} index={index} />
                ))}
              </div>
            )}
          </section>
        )}

        <PortalQuickAccess />
      </div>
    </main>
  );
}
