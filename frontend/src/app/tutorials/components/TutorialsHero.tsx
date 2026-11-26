"use client";

import React from "react";
import { motion } from "framer-motion";
import { Search, Sparkles, X } from "lucide-react";
import type { TutorialItem, UserRoleCategory } from "@/lib/tutorials/tutorialData";
import { ROLE_VISUALS } from "./tutorialTheme";

interface TutorialsHeroProps {
  tutorials: TutorialItem[];
  selectedRole: UserRoleCategory;
  onSelectRole: (role: UserRoleCategory) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  availableCategories: string[];
}

const ROLE_ORDER: UserRoleCategory[] = ["ALL", "ADMIN", "TEACHER", "STUDENT", "PARENT"];

export default function TutorialsHero({
  tutorials,
  selectedRole,
  onSelectRole,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  availableCategories,
}: TutorialsHeroProps) {
  const getRoleCount = (role: UserRoleCategory) => {
    if (role === "ALL") return tutorials.length;
    return tutorials.filter((t) => t.role === role || t.role === "ALL").length;
  };

  return (
    <section className="relative pt-8 pb-10 sm:pb-14 text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs text-blue-600 dark:text-blue-400 text-xs font-bold tracking-wide mb-6"
      >
        <Sparkles size={14} className="text-blue-500" />
        <span>Qefas Hub Help Center &amp; Video Academy</span>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.1] max-w-4xl mx-auto mb-4"
      >
        Learn Qefas Hub{" "}
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 dark:from-blue-400 dark:via-indigo-300 dark:to-sky-400">
          step by step
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="text-sm sm:text-base lg:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed mb-8 px-2"
      >
        Clear video walkthroughs and written guides for school administrators, teachers, students, and parents.
      </motion.p>

      {/* Elevated Search Bar */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="max-w-2xl mx-auto mb-7"
      >
        <div className="relative flex items-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg shadow-slate-900/5 dark:shadow-none focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all">
          <Search className="ml-4 size-5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search guides by topic, feature, or question..."
            className="w-full h-13 sm:h-14 px-3.5 bg-transparent text-sm sm:text-base font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="mr-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </motion.div>

      {/* Role Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {ROLE_ORDER.map((role) => {
          const config = ROLE_VISUALS[role];
          const Icon = config.icon;
          const isSelected = selectedRole === role;
          const count = getRoleCount(role);

          return (
            <button
              key={role}
              type="button"
              onClick={() => onSelectRole(role)}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-md"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80"
              }`}
            >
              <Icon size={15} className={isSelected ? "" : config.accentText} />
              <span>{config.label}</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                  isSelected
                    ? "bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Chips (shown when multiple categories exist) */}
      {availableCategories.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
          {["ALL", ...availableCategories].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                }`}
              >
                {cat === "ALL" ? "All Topics" : cat}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

