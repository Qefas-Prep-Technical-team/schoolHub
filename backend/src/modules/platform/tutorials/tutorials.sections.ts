/**
 * Valid tutorial section keys per dashboard role, in sidebar order.
 *
 * Copy of the keys in `frontend/src/lib/navigation/roleSections.ts` (the single source of
 * the sidebar sections). `backend/tests/tutorials.sections.test.ts` fails when the two lists
 * differ, so update both together.
 */
export type TutorialDashboardRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
export type TutorialRole = TutorialDashboardRole | "ALL";

export const TUTORIAL_DASHBOARD_ROLES: readonly TutorialDashboardRole[] = [
  "ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
];

export const GETTING_STARTED_SECTION_KEYS = ["introduction", "register-login"] as const;

export const ROLE_SECTION_KEYS: Record<TutorialDashboardRole, readonly string[]> = {
  ADMIN: [
    ...GETTING_STARTED_SECTION_KEYS,
    "dashboard",
    "school-profile",
    "team",
    "teachers",
    "students",
    "device-verification",
    "invitations",
    "classes",
    "linking-hub",
    "sessions",
    "subdomain",
    "inquiries",
    "final-results",
    "grades",
    "offline-grades",
    "transcript",
    "exams",
    "assignments",
    "subjects",
    "departments",
    "attendance",
    "library",
    "finance",
    "payments",
    "transactions",
    "reports",
    "communication",
    "gallery",
    "ai-tools",
    "simulations",
    "settings",
    "subscription",
    "support",
  ],
  TEACHER: [
    ...GETTING_STARTED_SECTION_KEYS,
    "dashboard",
    "school-profile",
    "students",
    "parents",
    "classes",
    "subjects",
    "assignments",
    "grades",
    "offline-grades",
    "final-results",
    "exams",
    "timetable",
    "reports",
    "linking-hub",
    "ai-tools",
    "resources",
    "documents",
    "messages",
    "notifications",
    "profile",
    "subscription",
    "settings",
    "support",
  ],
  STUDENT: [
    ...GETTING_STARTED_SECTION_KEYS,
    "dashboard",
    "school-profile",
    "classes",
    "assignments",
    "grades",
    "offline-grades",
    "final-results",
    "transcript",
    "exams",
    "attendance",
    "documents",
    "messages",
    "linking-hub",
    "notifications",
    "profile",
    "settings",
    "support",
    "subscription",
    "ai-study",
    "timetable",
  ],
  PARENT: [
    ...GETTING_STARTED_SECTION_KEYS,
    "dashboard",
    "children",
    "school-profile",
    "classes",
    "assignments",
    "exams",
    "offline-grades",
    "final-results",
    "performance",
    "attendance",
    "behavior",
    "messages",
    "subscription",
    "resources",
    "ai-insights",
    "events",
    "profile",
    "settings",
    "support",
  ],
};

const ALL_SECTION_KEYS = new Set<string>(
  TUTORIAL_DASHBOARD_ROLES.flatMap((role) => ROLE_SECTION_KEYS[role])
);

/** Section keys a tutorial with this role may use. Role ALL may use any role's key. */
export function getAllowedSectionKeys(role: TutorialRole): ReadonlySet<string> {
  if (role === "ALL") return ALL_SECTION_KEYS;
  return new Set(ROLE_SECTION_KEYS[role]);
}

export function isValidSectionKey(role: TutorialRole, sectionKey: string): boolean {
  return getAllowedSectionKeys(role).has(sectionKey);
}

/**
 * Best-effort mapping from the legacy `category` field (Setup / Academics / ...) to a
 * section key, used by the one-time catalogue migration. Falls back to `introduction`.
 */
export function mapLegacyCategoryToSection(role: TutorialRole, category: string | undefined): string {
  const byCategory: Record<string, Partial<Record<TutorialRole, string>> & { default: string }> = {
    Academics: { default: "grades", PARENT: "exams" },
    Assessments: { default: "exams" },
    Billing: { default: "subscription" },
    Communication: { default: "messages", ADMIN: "communication" },
  };
  const entry = category ? byCategory[category] : undefined;
  const candidate = entry ? entry[role] ?? entry.default : "introduction";
  return isValidSectionKey(role, candidate) ? candidate : "introduction";
}
