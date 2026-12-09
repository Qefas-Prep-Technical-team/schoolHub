import { Sparkles, Users, type LucideIcon } from "lucide-react";
import {
  DASHBOARD_ROLES,
  findRoleSection,
  type DashboardRole,
  type RoleSection,
} from "@/lib/navigation/roleSections";
import type { TutorialItem } from "@/lib/tutorials/tutorialData";
import type { PublicSectionGroup } from "./tutorialSections";

/**
 * The "All guides" tab. Every role's sidebar has its own sections, so here sections that cover
 * the same thing are combined across roles (e.g. Messages, Communication and Notifications) and
 * placed under broad topics. Each combined section lists the role section keys it takes in.
 * Keys not listed land in "More guides", so a new sidebar page can never hide a tutorial.
 */
interface CombinedSectionDef {
  /** Page anchor (`/tutorials?role=all#<key>`). */
  key: string;
  label: string;
  members: string[];
  /** Overrides the icon taken from the first member's sidebar entry. */
  icon?: LucideIcon;
}

interface TopicDef {
  key: string;
  label: string;
  sections: CombinedSectionDef[];
}

export const ALL_GUIDES_TOPICS: TopicDef[] = [
  {
    key: "getting-started",
    label: "Getting Started",
    sections: [
      { key: "introduction", label: "Introduction", members: ["introduction"] },
      { key: "register-login", label: "Register & Login", members: ["register-login"] },
      { key: "dashboard", label: "Dashboard & Overview", members: ["dashboard"] },
      { key: "profile-settings", label: "Profile & Settings", members: ["profile", "settings"] },
      { key: "support", label: "Help & Support", members: ["support"] },
    ],
  },
  {
    key: "school-people",
    label: "School & People",
    sections: [
      { key: "school-profile", label: "School Profile", members: ["school-profile"] },
      { key: "school-website", label: "School Website & Inquiries", members: ["subdomain", "inquiries"] },
      {
        key: "people",
        label: "Staff, Students & Parents",
        members: ["team", "teachers", "students", "parents", "children"],
        icon: Users,
      },
      { key: "invitations-linking", label: "Invitations & Linking", members: ["invitations", "linking-hub"] },
      { key: "security", label: "Sessions & Device Security", members: ["sessions", "device-verification"] },
    ],
  },
  {
    key: "classes-teaching",
    label: "Classes & Teaching",
    sections: [
      { key: "classes", label: "Classes", members: ["classes"] },
      { key: "timetable", label: "Timetable & Events", members: ["timetable", "events"] },
      { key: "subjects", label: "Subjects & Departments", members: ["subjects", "departments"] },
      { key: "assignments", label: "Assignments", members: ["assignments"] },
      { key: "resources", label: "Resources, Documents & Library", members: ["resources", "documents", "library"] },
      { key: "attendance", label: "Attendance & Behavior", members: ["attendance", "behavior"] },
    ],
  },
  {
    key: "exams-results",
    label: "Exams & Results",
    sections: [
      { key: "exams", label: "Exams & Quizzes", members: ["exams"] },
      { key: "grades", label: "Grades & Performance", members: ["grades", "offline-grades", "performance"] },
      { key: "results", label: "Final Results & Transcripts", members: ["final-results", "transcript"] },
      { key: "reports", label: "Reports & Analytics", members: ["reports"] },
    ],
  },
  {
    key: "communication",
    label: "Communication",
    sections: [
      { key: "messages", label: "Messages & Notifications", members: ["messages", "communication", "notifications"] },
      { key: "gallery", label: "Gallery & Media", members: ["gallery"] },
    ],
  },
  {
    key: "ai-tools",
    label: "AI & Tools",
    sections: [
      { key: "ai", label: "AI Tools", members: ["ai-tools", "ai-study", "ai-insights"] },
      { key: "simulations", label: "Simulations", members: ["simulations"] },
    ],
  },
  {
    key: "billing",
    label: "Billing & Subscription",
    sections: [
      { key: "subscription", label: "Subscription", members: ["subscription"] },
      { key: "finance", label: "Finance & Payments", members: ["finance", "payments", "transactions"] },
    ],
  },
];

const MORE_TOPIC = { key: "more", label: "More" };
const MORE_SECTION = { key: "more-guides", label: "More guides" };

/** First role section with this key, for its icon. */
function anyRoleSection(key: string): RoleSection | undefined {
  for (const role of DASHBOARD_ROLES) {
    const section = findRoleSection(role, key);
    if (section) return section;
  }
  return undefined;
}

function iconFor(members: string[]): LucideIcon {
  for (const key of members) {
    const section = anyRoleSection(key);
    if (section) return section.icon;
  }
  return Sparkles;
}

/** Role order inside a combined section: all-role guides first, then Admin → Parent. */
const ROLE_RANK: Record<string, number> = { ALL: 0, ADMIN: 1, TEACHER: 2, STUDENT: 3, PARENT: 4 };

export interface AllGuidesSectionGroup extends PublicSectionGroup {
  /** Role section keys combined here. */
  members: string[];
  /** Roles with a guide here, for the "Open for" links (role-ALL guides count for every role). */
  roles: DashboardRole[];
}

/**
 * Published tutorials grouped into the combined sections, in topic order. Only sections with at
 * least one tutorial are returned. Inside a section: all-role guides, then by role, then by the
 * member section's order, then the console order.
 */
export function buildAllGuidesGroups(tutorials: TutorialItem[]): AllGuidesSectionGroup[] {
  const sectionOf = new Map<string, { topic: { key: string; label: string }; def: CombinedSectionDef }>();
  for (const topic of ALL_GUIDES_TOPICS) {
    for (const def of topic.sections) {
      for (const member of def.members) sectionOf.set(member, { topic, def });
    }
  }

  const buckets = new Map<string, TutorialItem[]>();
  const unmapped: string[] = [];
  for (const item of tutorials) {
    const target = sectionOf.get(item.sectionKey);
    const key = target ? target.def.key : MORE_SECTION.key;
    if (!target && !unmapped.includes(item.sectionKey)) unmapped.push(item.sectionKey);
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }

  const defs: { topic: { key: string; label: string }; def: CombinedSectionDef }[] = [
    ...ALL_GUIDES_TOPICS.flatMap((topic) => topic.sections.map((def) => ({ topic, def }))),
    { topic: MORE_TOPIC, def: { ...MORE_SECTION, members: unmapped } },
  ];

  return defs
    .filter(({ def }) => buckets.has(def.key))
    .map(({ topic, def }) => {
      const items = (buckets.get(def.key) ?? []).sort(
        (a, b) =>
          (ROLE_RANK[a.role] ?? 9) - (ROLE_RANK[b.role] ?? 9) ||
          def.members.indexOf(a.sectionKey) - def.members.indexOf(b.sectionKey) ||
          a.order - b.order ||
          a.createdAt.localeCompare(b.createdAt)
      );
      const roles = DASHBOARD_ROLES.filter((role) =>
        items.some(
          (t) =>
            (t.role === role || t.role === "ALL") &&
            def.members.some((member) => findRoleSection(role, member))
        )
      );
      const section: RoleSection = {
        key: def.key,
        label: def.label,
        href: null,
        group: topic.label,
        groupKey: topic.key,
        icon: def.icon ?? iconFor(def.members),
      };
      return { section, tutorials: items, members: def.members, roles };
    });
}

/** The role's own section for a combined section: the first member key the role's sidebar has. */
export function roleSectionForCombined(role: DashboardRole, members: string[]): RoleSection | undefined {
  for (const key of members) {
    const section = findRoleSection(role, key);
    if (section) return section;
  }
  return undefined;
}
