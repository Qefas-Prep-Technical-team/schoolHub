"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, BookOpen, LayoutGrid, List, RotateCcw } from "lucide-react";
import { usePublishedTutorials } from "@/lib/tutorials/useTutorials";
import { DASHBOARD_ROLES } from "@/lib/navigation/roleSections";
import { getTutorialSection, type TutorialItem } from "@/lib/tutorials/tutorialData";
import TutorialsHero from "./components/TutorialsHero";
import FeaturedTutorialSpotlight from "./components/FeaturedTutorialSpotlight";
import PortalQuickAccess from "./components/PortalQuickAccess";
import TutorialSectionBlock from "./components/TutorialSectionBlock";
import OnThisPage from "./components/OnThisPage";
import { getRoleVisual } from "./components/tutorialTheme";
import { useSignedIn } from "./components/useSignedIn";
import {
  buildRoleSectionGroups,
  matchesTutorialSearch,
  tutorialsForRole,
  viewFromParam,
  viewToParam,
  type PublicSectionGroup,
  type TutorialsView,
} from "./components/tutorialSections";
import { buildAllGuidesGroups, type AllGuidesSectionGroup } from "./components/allGuidesTopics";

type SectionGroup = PublicSectionGroup | AllGuidesSectionGroup;

/** Text a guide can be found by on top of its own: its section names and audience. */
function searchContext(item: TutorialItem, group: SectionGroup): string {
  const own = getTutorialSection(item)?.label ?? "";
  const audience = item.role === "ALL" ? "all roles" : getRoleVisual(item.role).label;
  return `${group.section.label} ${own} ${audience}`;
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-white font-['Lexend'] overflow-x-clip pt-28 pb-20 selection:bg-blue-500 selection:text-white">
      <div className="fixed inset-x-0 top-0 h-[420px] bg-gradient-to-b from-blue-50/80 via-indigo-50/30 to-transparent dark:from-blue-950/25 dark:via-indigo-950/10 dark:to-transparent pointer-events-none z-0" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">{children}</div>
    </main>
  );
}

function SectionsSkeleton() {
  return (
    <div className="space-y-12">
      {[1, 2].map((block) => (
        <div key={block} className="space-y-5 animate-pulse">
          <div className="flex items-center gap-3.5 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
            <div className="size-11 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-6 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3].map((card) => (
              <div
                key={card}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden"
              >
                <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
                <div className="p-6 space-y-3">
                  <div className="h-5 w-4/5 rounded-lg bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function TutorialsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isSignedIn = useSignedIn();

  const { data, isLoading, isError, error, refetch } = usePublishedTutorials();
  const tutorials = useMemo(() => data ?? [], [data]);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // "All guides" (default) combines alike sections across roles; a role tab follows its sidebar.
  const view: TutorialsView = viewFromParam(searchParams.get("role"));
  const role = view === "ALL" ? undefined : view;
  const visual = getRoleVisual(view);
  const audienceWord = role ? `${visual.shortLabel.toLowerCase()} ` : "";

  const selectRole = (next: TutorialsView) => {
    setSearchQuery("");
    router.replace(`${pathname}?role=${viewToParam(next)}`, { scroll: false });
  };

  const allGroups = useMemo<SectionGroup[]>(
    () => (role ? buildRoleSectionGroups(tutorials, role) : buildAllGuidesGroups(tutorials)),
    [tutorials, role]
  );

  const groups = useMemo<SectionGroup[]>(() => {
    if (!searchQuery.trim()) return allGroups;
    return allGroups
      .map((group) => ({
        ...group,
        tutorials: group.tutorials.filter((t) =>
          matchesTutorialSearch(t, searchQuery, searchContext(t, group))
        ),
      }))
      .filter((group) => group.tutorials.length > 0);
  }, [allGroups, searchQuery]);

  const featured = useMemo(() => {
    if (searchQuery.trim()) return null;
    const pool = role ? tutorialsForRole(tutorials, role) : tutorials;
    return pool.find((t) => t.featured) ?? null;
  }, [tutorials, role, searchQuery]);

  // Honour #section links once that role's sections are on the page.
  const groupKeys = allGroups.map((g) => g.section.key).join(",");
  useEffect(() => {
    if (!groupKeys) return;
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!hash) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [groupKeys]);

  // Nothing published for any role (and the request succeeded).
  // A 503 means the server has no tutorials table yet (migration pending): to visitors that is
  // the same as nothing published. Other failures keep the "could not be loaded" retry state.
  const notSetUp = isError && (error as { response?: { status?: number } } | null)?.response?.status === 503;
  const catalogueEmpty = !isLoading && ((!isError && tutorials.length === 0) || notSetUp);

  const otherRolesWithVideos = role
    ? DASHBOARD_ROLES.filter((r) => r !== role && tutorialsForRole(tutorials, r).length > 0)
    : [];

  return (
    <>
      <TutorialsHero
        tutorials={tutorials}
        selectedRole={view}
        onSelectRole={selectRole}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hideCounts={isLoading}
      />

      {!isLoading && featured && <FeaturedTutorialSpotlight tutorial={featured} viewRole={role} />}

      {isLoading ? (
        <SectionsSkeleton />
      ) : catalogueEmpty ? (
        <section className="space-y-6">
          <div className="pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {role ? `${visual.label} Guides` : "Browse All Guides"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">Showing 0 guides</p>
          </div>
          <div className="text-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="size-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <BookOpen size={26} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              No tutorials published yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Video walkthroughs and step-by-step documentation will appear here as soon as they are
              published.
            </p>
          </div>
        </section>
      ) : isError ? (
        <div className="text-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <AlertTriangle className="mx-auto mb-3 text-amber-500" size={28} />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
            Tutorials could not be loaded
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
            Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Try again</span>
          </button>
        </div>
      ) : groups.length === 0 ? (
        <div className="text-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="size-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
            <BookOpen size={26} />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
            {searchQuery.trim()
              ? `No ${audienceWord}guides match “${searchQuery.trim()}”`
              : `No ${audienceWord}videos published yet`}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
            {searchQuery.trim()
              ? "Try another keyword, or clear the search to see every section."
              : "Video walkthroughs for this role will appear here as soon as they are published."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                Clear search
              </button>
            )}
            {!searchQuery.trim() &&
              otherRolesWithVideos.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => selectRole(r)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  See {getRoleVisual(r).label.toLowerCase()} guides
                </button>
              ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-end">
            <div
              role="group"
              aria-label="Tutorial layout"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <LayoutGrid size={14} />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <List size={14} />
                <span>List</span>
              </button>
            </div>
          </div>

          <div className={groups.length >= 2 ? "lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10" : undefined}>
            <OnThisPage groups={groups} accentText={visual.accentText} />
            <div className="space-y-14 min-w-0">
              {groups.map((group) => (
                <TutorialSectionBlock
                  key={group.section.key}
                  role={role}
                  group={group}
                  isSignedIn={isSignedIn}
                  hasSidebar={groups.length >= 2}
                  viewMode={viewMode}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <PortalQuickAccess />
    </>
  );
}

export default function TutorialsPage() {
  return (
    <PageShell>
      <Suspense fallback={<SectionsSkeleton />}>
        <TutorialsContent />
      </Suspense>
    </PageShell>
  );
}
