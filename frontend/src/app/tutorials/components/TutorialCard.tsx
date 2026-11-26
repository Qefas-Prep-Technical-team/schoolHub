"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Clock, ListChecks, Play } from "lucide-react";
import { getTutorialSlug, type TutorialItem } from "@/lib/tutorials/tutorialData";
import { getRoleVisual } from "./tutorialTheme";

interface TutorialCardProps {
  item: TutorialItem;
  index: number;
}

export default function TutorialCard({ item, index }: TutorialCardProps) {
  const roleVisual = getRoleVisual(item.role);
  const slug = getTutorialSlug(item);

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.24) }}
      className="group flex flex-col bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 dark:hover:shadow-none hover:border-blue-500/40 hover:-translate-y-1 transition-all duration-300"
    >
      {/* 16:9 Thumbnail */}
      <Link
        href={`/tutorials/${slug}`}
        className="relative aspect-video w-full overflow-hidden bg-slate-950 block"
      >
        <Image
          src={item.thumbnail || "/image/backgroundSchool.jpg"}
          alt={item.title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />

        <div className="absolute inset-0 m-auto size-12 rounded-full bg-white/95 text-blue-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
          <Play size={18} className="fill-blue-600 ml-0.5" />
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/70 backdrop-blur-md">
            <Clock size={12} />
            {item.duration}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-md">
            <ListChecks size={12} />
            {item.steps.length} {item.steps.length === 1 ? "Step" : "Steps"}
          </span>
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
            <span className="text-[11px] font-semibold text-slate-400">
              {item.category} • {item.difficulty}
            </span>
          </div>

          <Link href={`/tutorials/${slug}`} className="block">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
              {item.title}
            </h3>
          </Link>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {item.summary}
          </p>
        </div>

        {/* Single Clear CTA Footer */}
        <Link
          href={`/tutorials/${slug}`}
          className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors"
        >
          <span>Watch Video &amp; Read Guide</span>
          <ArrowRight
            size={15}
            className="transform group-hover:translate-x-1 transition-transform"
          />
        </Link>
      </div>
    </motion.article>
  );
}

