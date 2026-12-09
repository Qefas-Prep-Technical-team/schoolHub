"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { findRoleSection, type DashboardRole } from "@/lib/navigation/roleSections";
import TutorialCard from "./TutorialCard";
import { getRoleVisual } from "./tutorialTheme";
import { getSectionQuickLink, type PublicSectionGroup } from "./tutorialSections";
import type { AllGuidesSectionGroup } from "./allGuidesTopics";

interface TutorialSectionBlockProps {
  /** The role tab; omitted on "All guides", where the section combines several roles. */
  role?: DashboardRole;
  group: PublicSectionGroup | AllGuidesSectionGroup;
  isSignedIn: boolean;
  /** True when the left "On this page" sidebar is visible on desktop. */
  hasSidebar?: boolean;
  viewMode?: "grid" | "list";
}

function isCombined(group: PublicSectionGroup | AllGuidesSectionGroup): group is AllGuidesSectionGroup {
  return "members" in group;
}

/** One section on the public page: heading, divider, cards and quick link(s). */
export default function TutorialSectionBlock({
  role,
  group,
  isSignedIn,
  hasSidebar = false,
  viewMode = "grid",
}: TutorialSectionBlockProps) {
  const { section, tutorials } = group;
  const Icon = section.icon;
  const visual = getRoleVisual(role ?? "ALL");
  const quickLink = role ? getSectionQuickLink(role, section, isSignedIn) : null;

  // "All guides": one link per role that has a guide here, to that role's own page. The page
  // is the role section of that role's first guide in this combined section.
  const roleLinks =
    !role && isCombined(group)
      ? group.roles.flatMap((r) => {
          const item = tutorials.find(
            (t) => (t.role === r || t.role === "ALL") && findRoleSection(r, t.sectionKey)
          );
          const roleSection = item ? findRoleSection(r, item.sectionKey) : undefined;
          const link = roleSection ? getSectionQuickLink(r, roleSection, isSignedIn) : null;
          return link ? [{ role: r, href: link.href }] : [];
        })
      : [];
  const showMemberSection = !role && isCombined(group) && group.members.length > 1;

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

        {roleLinks.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
            <span className="text-[11px] font-bold text-slate-400 mr-0.5">Open for</span>
            {roleLinks.map(({ role: r, href }) => {
              const rv = getRoleVisual(r);
              return (
                <Link
                  key={r}
                  href={href}
                  className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full border hover:opacity-80 transition-opacity ${rv.pillClass}`}
                >
                  {rv.shortLabel}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {viewMode === "list" ? (
        <div className="space-y-4">
          {tutorials.map((item, index) => (
            <TutorialCard
              key={item.id}
              item={item}
              index={index}
              viewRole={role}
              showSection={showMemberSection}
              layout="horizontal"
            />
          ))}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${
            hasSidebar ? "" : "xl:grid-cols-3"
          }`}
        >
          {tutorials.map((item, index) => (
            <TutorialCard
              key={item.id}
              item={item}
              index={index}
              viewRole={role}
              showSection={showMemberSection}
              layout="vertical"
            />
          ))}
        </div>
      )}
    </section>
  );
}
