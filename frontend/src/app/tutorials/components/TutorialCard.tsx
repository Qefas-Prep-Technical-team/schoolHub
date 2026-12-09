"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Clock, ListChecks, Play } from "lucide-react";
import {
  formatDuration,
  getTutorialSection,
  getTutorialSlug,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import type { DashboardRole } from "@/lib/navigation/roleSections";
import { getRoleVisual } from "./tutorialTheme";
import { roleToParam } from "./tutorialSections";
import TutorialThumbnailMedia from "./TutorialThumbnailMedia";

interface TutorialCardProps {
  item: TutorialItem;
  index: number;
  /** Role tab the card is shown under; carried to the detail page for role-ALL tutorials. */
  viewRole?: DashboardRole;
  /** Hide the section label when the card already sits under its section heading. */
  showSection?: boolean;
  /** Horizontal card layout for sections with a single video. */
  layout?: "vertical" | "horizontal";
}

export function tutorialHref(item: TutorialItem, viewRole?: DashboardRole): string {
  const base = `/tutorials/${encodeURIComponent(getTutorialSlug(item))}`;
  return viewRole ? `${base}?role=${roleToParam(viewRole)}` : base;
}

export default function TutorialCard({
  item,
  index,
  viewRole,
  showSection = false,
  layout = "vertical",
}: TutorialCardProps) {
  const roleVisual = getRoleVisual(viewRole ?? item.role);
  const href = tutorialHref(item, viewRole);
  const duration = formatDuration(item.durationSec);
  const section = getTutorialSection(item, viewRole);
  const isHorizontal = layout === "horizontal";

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.24) }}
      className={`group flex bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 dark:hover:shadow-none hover:border-blue-500/40 hover:-translate-y-0.5 transition-all duration-300 ${
        isHorizontal ? "flex-col sm:flex-row" : "flex-col"
      }`}
    >
      {/* 16:9 Thumbnail */}
      <Link
        href={href}
        className={`relative aspect-video overflow-hidden bg-slate-950 block shrink-0 ${
          isHorizontal ? "w-full sm:w-72 md:w-80" : "w-full"
        }`}
      >
        <TutorialThumbnailMedia
          item={item}
          sizes={
            isHorizontal
              ? "(min-width: 768px) 320px, 100vw"
              : "(min-width: 1024px) 45vw, (min-width: 768px) 50vw, 100vw"
          }
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />

        <div className="absolute inset-0 m-auto size-12 rounded-full bg-white/95 text-blue-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
          <Play size={18} className="fill-blue-600 ml-0.5" />
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[11px] font-semibold">
          {duration ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/70 backdrop-blur-md">
              <Clock size={12} />
              {duration}
            </span>
          ) : (
            <span />
          )}
          {item.steps.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-md">
              <ListChecks size={12} />
              {item.steps.length} {item.steps.length === 1 ? "Step" : "Steps"}
            </span>
          )}
        </div>
      </Link>

      {/* Body */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${roleVisual.pillClass}`}
            >
              {roleVisual.shortLabel}
            </span>
            <span className="text-[11px] font-semibold text-slate-400 truncate">
              {showSection && section ? `${section.label} • ` : ""}
              {item.difficulty}
            </span>
          </div>

          <Link href={href} className="block">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
              {item.title}
            </h3>
          </Link>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {item.summary}
          </p>
        </div>

        <Link
          href={href}
          className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors"
        >
          <span>Watch video &amp; read guide</span>
          <ArrowRight size={15} className="transform group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </motion.article>
  );
}
