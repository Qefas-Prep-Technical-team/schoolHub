"use client";

import React, { useEffect, useState } from "react";
import type { PublicSectionGroup } from "./tutorialSections";

interface OnThisPageProps {
  groups: PublicSectionGroup[];
  accentText: string;
}

/** Highlights the section heading nearest the top of the viewport. */
function useActiveSection(keyList: string): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const keys = keyList ? keyList.split(",") : [];
    if (keys.length === 0 || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        }
        const first = keys.find((key) => visible.has(key));
        if (first) setActive(first);
      },
      { rootMargin: "-112px 0px -55% 0px" }
    );
    for (const key of keys) {
      const el = document.getElementById(key);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [keyList]);

  return active;
}

function jumpTo(key: string) {
  const el = document.getElementById(key);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  // Keep ?role= and put the section in the hash so the position can be shared.
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${key}`);
}

/** Sticky jump list on wide screens; a dropdown on small ones. */
export default function OnThisPage({ groups, accentText }: OnThisPageProps) {
  const active = useActiveSection(groups.map((g) => g.section.key).join(","));

  if (groups.length < 2) return null;

  return (
    <>
      {/* Mobile / tablet */}
      <div className="lg:hidden sticky top-20 z-20 -mx-1 px-1 py-2 bg-slate-50/90 dark:bg-[#070b14]/90 backdrop-blur">
        <label htmlFor="tutorials-jump" className="sr-only">
          Jump to section
        </label>
        <select
          id="tutorials-jump"
          value={active ?? ""}
          onChange={(e) => e.target.value && jumpTo(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="" disabled>
            On this page…
          </option>
          {groups.map(({ section, tutorials }) => (
            <option key={section.key} value={section.key}>
              {section.label} ({tutorials.length})
            </option>
          ))}
        </select>
      </div>

      {/* Desktop */}
      <nav aria-label="On this page" className="hidden lg:block sticky top-28 self-start max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">
          On this page
        </p>
        <ul className="space-y-0.5 border-l border-slate-200 dark:border-slate-800">
          {groups.map(({ section, tutorials }) => {
            const isActive = active === section.key;
            return (
              <li key={section.key}>
                <a
                  href={`#${section.key}`}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpTo(section.key);
                  }}
                  aria-current={isActive ? "location" : undefined}
                  className={`-ml-px flex items-center justify-between gap-2 pl-3.5 pr-1 py-1.5 border-l-2 text-[13px] transition-colors ${
                    isActive
                      ? `border-current font-bold ${accentText}`
                      : "border-transparent font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span className="truncate">{section.label}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums">{tutorials.length}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
