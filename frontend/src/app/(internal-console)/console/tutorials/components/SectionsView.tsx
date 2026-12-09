"use client";

import React, { useMemo, useState } from "react";
import {
  ROLE_SECTIONS,
  groupRoleSections,
  type DashboardRole,
} from "@/lib/navigation/roleSections";
import type { TutorialItem } from "@/lib/tutorials/tutorialData";
import SectionRow, { type SectionRowActions } from "./SectionRow";

interface SectionsViewProps extends SectionRowActions {
  role: DashboardRole;
  tutorials: TutorialItem[];
  isLoading: boolean;
  isBusy: boolean;
}

/** Tutorials shown in one section of a role's tab: that role's and role-ALL ones, in order. */
export function tutorialsForSection(
  tutorials: TutorialItem[],
  role: DashboardRole,
  sectionKey: string
): TutorialItem[] {
  return tutorials
    .filter((t) => t.sectionKey === sectionKey && (t.role === role || t.role === "ALL"))
    .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export default function SectionsView({ role, tutorials, isLoading, isBusy, ...actions }: SectionsViewProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const groups = useMemo(() => groupRoleSections(ROLE_SECTIONS[role]), [role]);

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <section key={group.groupKey} className="space-y-2.5">
          <h3 className="px-1 text-[11px] font-black uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
            {group.group}
          </h3>
          <div className="space-y-2">
            {group.sections.map((section) => {
              const items = tutorialsForSection(tutorials, role, section.key);
              return (
                <SectionRow
                  key={section.key}
                  section={section}
                  tutorials={items}
                  moveTargets={ROLE_SECTIONS[role]}
                  isExpanded={expanded.has(section.key)}
                  isBusy={isBusy}
                  onToggle={() => toggle(section.key)}
                  {...actions}
                />
              );
            })}
          </div>
        </section>
      ))}
      <p className="text-[11px] text-slate-400 px-1">
        Videos marked “All roles” show in the matching section on every role&apos;s tab.
      </p>
    </div>
  );
}
