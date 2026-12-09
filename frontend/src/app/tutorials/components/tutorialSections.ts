import {
  ROLE_AUTH_LINKS,
  ROLE_SECTIONS,
  isDashboardRole,
  type DashboardRole,
  type RoleSection,
} from "@/lib/navigation/roleSections";
import type { TutorialItem } from "@/lib/tutorials/tutorialData";

/** URL value of `?role=` for each role, e.g. `?role=teacher`. */
export function roleToParam(role: DashboardRole): string {
  return role.toLowerCase();
}

export function roleFromParam(value: string | null | undefined): DashboardRole | null {
  const upper = (value ?? "").toUpperCase();
  return isDashboardRole(upper) ? upper : null;
}

/** A public tab: one role's sections, or every guide with alike sections combined. */
export type TutorialsView = DashboardRole | "ALL";

export function viewToParam(view: TutorialsView): string {
  return view.toLowerCase();
}

/** `?role=` value to a tab. Missing or unknown values open "All guides". */
export function viewFromParam(value: string | null | undefined): TutorialsView {
  return roleFromParam(value) ?? "ALL";
}

export function tutorialsForRole(tutorials: TutorialItem[], role: DashboardRole): TutorialItem[] {
  return tutorials.filter((t) => t.role === role || t.role === "ALL");
}

export interface PublicSectionGroup {
  section: RoleSection;
  tutorials: TutorialItem[];
}

/**
 * A role's sidebar sections that have at least one tutorial, in sidebar order, each with its
 * tutorials sorted by their console order. Role-ALL tutorials appear in the matching section.
 */
export function buildRoleSectionGroups(
  tutorials: TutorialItem[],
  role: DashboardRole
): PublicSectionGroup[] {
  const bySection = new Map<string, TutorialItem[]>();
  for (const item of tutorialsForRole(tutorials, role)) {
    const list = bySection.get(item.sectionKey) ?? [];
    list.push(item);
    bySection.set(item.sectionKey, list);
  }
  return ROLE_SECTIONS[role]
    .filter((section) => bySection.has(section.key))
    .map((section) => ({
      section,
      tutorials: (bySection.get(section.key) ?? []).sort(
        (a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt)
      ),
    }));
}

export function matchesTutorialSearch(item: TutorialItem, query: string, sectionLabel = ""): boolean {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  return (
    item.title.toLowerCase().includes(q) ||
    item.summary.toLowerCase().includes(q) ||
    sectionLabel.toLowerCase().includes(q) ||
    item.keyTakeaways.some((k) => k.toLowerCase().includes(q)) ||
    item.steps.some(
      (s) => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    )
  );
}

export interface SectionQuickLink {
  href: string;
  label: string;
}

/**
 * Where a section's "Open …" link goes.
 * - Introduction: the role's sign-up page ("Get started").
 * - Register & Login: the role's login page.
 * - Dashboard sections: the page itself when signed in. When signed out, the role's own login
 *   page with `?redirect=` back to it: on the main domain the dashboard guard otherwise sends
 *   visitors to the generic /login picker and the destination is lost.
 */
export function getSectionQuickLink(
  role: DashboardRole,
  section: RoleSection,
  isSignedIn: boolean
): SectionQuickLink | null {
  const auth = ROLE_AUTH_LINKS[role];
  if (section.key === "introduction") return { href: auth.signup, label: "Get started" };
  if (section.key === "register-login") return { href: auth.login, label: `Open ${section.label}` };
  if (!section.href) return null;
  const href = isSignedIn
    ? section.href
    : `${auth.login}?redirect=${encodeURIComponent(section.href)}`;
  return { href, label: `Open ${section.label}` };
}
