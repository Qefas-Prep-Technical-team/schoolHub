"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, Clock, FileText, Play, Sparkles } from "lucide-react";
import {
  formatDuration,
  getTutorialSection,
  resolveTutorialThumbnail,
  type TutorialItem,
} from "@/lib/tutorials/tutorialData";
import type { DashboardRole } from "@/lib/navigation/roleSections";
import { getRoleVisual } from "./tutorialTheme";
import { tutorialHref } from "./TutorialCard";

interface FeaturedTutorialSpotlightProps {
  tutorial: TutorialItem;
  viewRole?: DashboardRole;
}

export default function FeaturedTutorialSpotlight({
  tutorial,
  viewRole,
}: FeaturedTutorialSpotlightProps) {
  const roleVisual = getRoleVisual(viewRole ?? tutorial.role);
  const href = tutorialHref(tutorial, viewRole);
  const duration = formatDuration(tutorial.durationSec);
  const section = getTutorialSection(tutorial, viewRole);

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-12 sm:mb-16"
    >
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-900/5 dark:shadow-none overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left: 16:9 Media Cover */}
          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[320px] bg-slate-950 group overflow-hidden">
            <Image
              src={resolveTutorialThumbnail(tutorial)}
              alt={tutorial.title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover group-hover:scale-105 transition-transform duration-700 opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />

            <Link
              href={href}
              aria-label={`Watch ${tutorial.title}`}
              className="absolute inset-0 m-auto size-16 sm:size-20 rounded-full bg-white/95 hover:bg-white text-blue-600 flex items-center justify-center shadow-2xl transform group-hover:scale-110 active:scale-95 transition-all"
            >
              <Play size={26} className="fill-blue-600 ml-1" />
            </Link>

            <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold shadow-md">
              <Sparkles size={12} />
              <span>Featured Walkthrough</span>
            </div>

            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white text-xs font-semibold">
              {duration ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-md">
                  <Clock size={13} />
                  {duration}
                </span>
              ) : (
                <span />
              )}
              {tutorial.steps.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-white/15 backdrop-blur-md">
                  {tutorial.steps.length} {tutorial.steps.length === 1 ? "Step" : "Steps"}
                </span>
              )}
            </div>
          </div>

          {/* Right: Readable Summary & Takeaways */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full border ${roleVisual.pillClass}`}
                >
                  {roleVisual.shortLabel}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {section ? `${section.label} • ` : ""}
                  {tutorial.difficulty}
                </span>
              </div>

              <Link href={href} className="block group">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-tight">
                  {tutorial.title}
                </h2>
              </Link>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                {tutorial.summary}
              </p>

              {tutorial.keyTakeaways.length > 0 && (
                <div className="pt-1 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    What you&apos;ll learn
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {tutorial.keyTakeaways.slice(0, 4).map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300"
                      >
                        <CheckCircle2
                          size={15}
                          className="text-emerald-500 shrink-0 mt-0.5"
                        />
                        <span className="line-clamp-2">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Link
                href={href}
                className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-600/20 transition-all active:scale-[0.98]"
              >
                <Play size={16} className="fill-white" />
                <span>Start Walkthrough</span>
              </Link>
              <Link
                href={href}
                className="inline-flex items-center justify-center gap-2 px-5 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-sm transition-colors"
              >
                <FileText size={16} />
                <span>Read Guide</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

