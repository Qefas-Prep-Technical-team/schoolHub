"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { DashboardRole } from "@/lib/navigation/roleSections";
import TutorialCard from "./TutorialCard";
import { getRoleVisual } from "./tutorialTheme";
import { getSectionQuickLink, type PublicSectionGroup } from "./tutorialSections";

interface TutorialSectionBlockProps {
  role: DashboardRole;
  group: PublicSectionGroup;
  isSignedIn: boolean;
}

/** One dashboard section on the public page: heading, divider, cards and a quick link. */
export default function TutorialSectionBlock({ role, group, isSignedIn }: TutorialSectionBlockProps) {
  const { section, tutorials } = group;
  const Icon = section.icon;
  const visual = getRoleVisual(role);
  const quickLink = getSectionQuickLink(role, section, isSignedIn);

  return (
    <section id={section.key} aria-labelledby={`${section.key}-heading`} className="scroll-mt-28 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className={`size-11 shrink-0 rounded-xl ${visual.iconBg} flex items-center justify-center shadow-sm`}>
            <Icon size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              {section.group}
            </p>
            <h2
              id={`${section.key}-heading`}
              className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight"
            >
              {section.label}
            </h2>
          </div>
          <span className="ml-1 shrink-0 text-[11px] px-2 py-0.5 rounded-full font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            {tutorials.length} {tutorials.length === 1 ? "video" : "videos"}
          </span>
        </div>

        {quickLink && (
          <Link
            href={quickLink.href}
            className={`group inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${visual.accentText} hover:underline self-start sm:self-auto`}
          >
            <span>{quickLink.label}</span>
            <ArrowRight size={15} className="transform group-hover:translate-x-1 transition-transform" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {tutorials.map((item, index) => (
          <TutorialCard key={item.id} item={item} index={index} viewRole={role} />
        ))}
      </div>
    </section>
  );
}
