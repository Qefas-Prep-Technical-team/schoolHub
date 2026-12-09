/**
 * Single source of truth for every role's dashboard sidebar sections.
 *
 * Used by:
 *  - the dashboard sidebars (admin nav config, teacher / student / parent app-sidebar),
 *  - the internal console page manifests (`console/features/components/rolePagesManifest.ts`),
 *  - the tutorials library (`/tutorials`, `/console/tutorials`) to group videos by section.
 *
 * Section `key`s are stored on tutorials (`PlatformTutorial.sectionKey`) and used as page
 * anchors (`/tutorials?role=teacher#exams`). Never rename a key without migrating the data.
 * The backend keeps a copy of the keys in
 * `backend/src/modules/platform/tutorials/tutorials.sections.ts`; the backend test
 * `backend/tests/tutorials.sections.test.ts` fails if the two drift apart.
 *
 * Keys are shared across roles where the page means the same thing (e.g. `exams`, `grades`,
 * `subscription`), so a tutorial for every role (role ALL) lands in the matching section
 * on each role's tab.
 */
import {
  Award,
  BarChart3,
  BellRing,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  Brain,
  BrainCircuit,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Folder,
  Globe,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LibraryBig,
  LifeBuoy,
  Link2,
  LogIn,
  MailPlus,
  MessageCircle,
  MessageSquare,
  Rocket,
  School,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  User2,
  UserCircle,
  Users,
  WalletCards,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type DashboardRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export const DASHBOARD_ROLES: readonly DashboardRole[] = [
  "ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
] as const;

export interface RoleSection {
  /** Stable slug stored on tutorials and used as the page anchor. */
  key: string;
  label: string;
  /** Dashboard page this section documents. `null` for the Introduction section. */
  href: string | null;
  /** Sidebar group label, e.g. "Academics". */
  group: string;
  /** Sidebar group id used by the sidebars' own section maps, e.g. "academics". */
  groupKey: string;
  icon: LucideIcon;
  /** Sidebar feature flag key. Absent for the Getting Started sections. */
  featureKey?: string;
}

/** A section that maps to a real sidebar link. */
export interface DashboardSection extends RoleSection {
  href: string;
  featureKey: string;
}

export const GETTING_STARTED_GROUP_KEY = "getting-started";
export const GETTING_STARTED_GROUP_LABEL = "Getting Started";

/** Login and sign-up pages per role (see `app/(auth)/login/*` and `app/(auth)/signup/*`). */
export const ROLE_AUTH_LINKS: Record<DashboardRole, { login: string; signup: string }> = {
  ADMIN: { login: "/login/school-admin", signup: "/signup/school" },
  TEACHER: { login: "/login/teacher", signup: "/signup/teacher" },
  STUDENT: { login: "/login/student", signup: "/signup/student" },
  PARENT: { login: "/login/parent", signup: "/signup/parent" },
};

function gettingStartedSections(role: DashboardRole): RoleSection[] {
  return [
    {
      key: "introduction",
      label: "Introduction",
      href: null,
      group: GETTING_STARTED_GROUP_LABEL,
      groupKey: GETTING_STARTED_GROUP_KEY,
      icon: Rocket,
    },
    {
      key: "register-login",
      label: "Register & Login",
      href: ROLE_AUTH_LINKS[role].login,
      group: GETTING_STARTED_GROUP_LABEL,
      groupKey: GETTING_STARTED_GROUP_KEY,
      icon: LogIn,
    },
  ];
}

// ---------------------------------------------------------------------------
// ADMIN — mirrors app/dashboard/admin/components/adminNavConfig.ts
// ---------------------------------------------------------------------------
const ADMIN_GROUPS = {
  core: "Core Management",
  academics: "Academics",
  administration: "Administration",
  communication: "Communication",
  advanced: "Advanced Tools",
  settings: "Settings",
} as const;

function admin(
  key: string,
  label: string,
  href: string,
  groupKey: keyof typeof ADMIN_GROUPS,
  icon: LucideIcon,
  featureKey: string
): DashboardSection {
  return { key, label, href, group: ADMIN_GROUPS[groupKey], groupKey, icon, featureKey };
}

export const ADMIN_DASHBOARD_SECTIONS: DashboardSection[] = [
  admin("dashboard", "Overview", "/dashboard/admin", "core", LayoutDashboard, "overview"),
  admin("school-profile", "School Profile", "/dashboard/admin/school-profile", "core", Building2, "schoolProfile"),
  admin("team", "Team", "/dashboard/admin/team", "core", Shield, "team"),
  admin("teachers", "Teachers", "/dashboard/admin/teachers", "core", Users, "teachers"),
  admin("students", "Students", "/dashboard/admin/students", "core", GraduationCap, "students"),
  admin("device-verification", "Student Device Verification", "/dashboard/admin/device-verifications", "core", ShieldCheck, "deviceVerifications"),
  admin("invitations", "Invitations", "/dashboard/admin/invitations", "core", MailPlus, "invitations"),
  admin("classes", "Classes & Timetable", "/dashboard/admin/classes", "core", CalendarDays, "classes"),
  admin("linking-hub", "Linking Hub", "/dashboard/admin/linking", "core", BrainCircuit, "linkingHub"),
  admin("sessions", "Session Management", "/dashboard/admin/sessions", "core", CalendarDays, "sessions"),
  admin("subdomain", "Sub Domain", "/dashboard/admin/subdomain", "core", Globe, "subdomain"),
  // Inquiries is gated by the subdomain feature in the sidebar.
  admin("inquiries", "Inquiries", "/dashboard/admin/inquiries", "core", MessageSquare, "subdomain"),
  admin("final-results", "Final Result", "/dashboard/admin/records", "core", Folder, "records"),

  admin("grades", "Grades", "/dashboard/admin/grades", "academics", Award, "grades"),
  admin("offline-grades", "Offline Grades", "/dashboard/admin/offline-grades", "academics", FileSpreadsheet, "offlineGrades"),
  admin("transcript", "Transcripts", "/dashboard/admin/transcript", "academics", GraduationCap, "transcript"),
  admin("exams", "Exam Setup", "/dashboard/admin/exams", "academics", BookOpenCheck, "exams"),
  admin("assignments", "Assignments", "/dashboard/admin/assignments", "academics", ClipboardList, "assignments"),
  admin("subjects", "Subjects", "/dashboard/admin/subjects", "academics", BookOpenCheck, "subjects"),
  admin("departments", "Departments", "/dashboard/admin/departments", "academics", Building2, "departments"),
  admin("attendance", "Attendance", "/dashboard/admin/attendance", "academics", CheckSquare, "attendance"),
  admin("library", "Library", "/dashboard/admin/library", "academics", LibraryBig, "library"),

  admin("finance", "Finance", "/dashboard/admin/finance", "administration", CreditCard, "finance"),
  admin("payments", "Payments", "/dashboard/admin/payments", "administration", WalletCards, "payments"),
  admin("transactions", "Transaction History", "/dashboard/admin/transactions", "administration", CreditCard, "transactionHistory"),
  admin("reports", "Reports & Analytics", "/dashboard/admin/reports", "administration", BarChart3, "reports"),

  admin("communication", "Communication", "/dashboard/admin/chat", "communication", MessageSquare, "communication"),
  admin("gallery", "Gallery & Media", "/dashboard/admin/gallery", "communication", Landmark, "gallery"),

  admin("ai-tools", "Artificial Intelligence", "/dashboard/admin/ai-tools", "advanced", BrainCircuit, "aiTools"),
  admin("simulations", "Simulations", "/dashboard/admin/simulations", "advanced", Workflow, "simulations"),

  admin("settings", "Settings", "/dashboard/admin/settings", "settings", Settings, "settings"),
  admin("subscription", "Subscription", "/dashboard/admin/billing", "settings", CreditCard, "billing"),
  admin("support", "Help & Support", "/dashboard/admin/support", "settings", MessageSquare, "support"),
];

// ---------------------------------------------------------------------------
// TEACHER — mirrors app/dashboard/teacher/components/app-sidebar.tsx
// ---------------------------------------------------------------------------
const TEACHER_GROUPS = {
  primary: "Primary",
  academic: "Academic",
  ecosystem: "Ecosystem",
  communication: "Communication",
  account: "Account",
} as const;

function teacher(
  key: string,
  label: string,
  href: string,
  groupKey: keyof typeof TEACHER_GROUPS,
  icon: LucideIcon,
  featureKey: string
): DashboardSection {
  return { key, label, href, group: TEACHER_GROUPS[groupKey], groupKey, icon, featureKey };
}

export const TEACHER_DASHBOARD_SECTIONS: DashboardSection[] = [
  teacher("dashboard", "Dashboard", "/dashboard/teacher", "primary", LayoutDashboard, "dashboard"),
  teacher("school-profile", "School Profile", "/dashboard/teacher/school-profile", "primary", School, "schoolProfile"),
  teacher("students", "Students", "/dashboard/teacher/students", "primary", Users, "students"),
  teacher("parents", "Parents", "/dashboard/teacher/parents", "primary", User2, "parents"),
  teacher("classes", "My Classes", "/dashboard/teacher/my-classes", "primary", BookOpenCheck, "classes"),

  teacher("subjects", "Subjects", "/dashboard/teacher/subjects", "academic", BookOpen, "subjects"),
  teacher("assignments", "Assignments", "/dashboard/teacher/assignments", "academic", ClipboardList, "assignments"),
  teacher("grades", "Grades", "/dashboard/teacher/grades", "academic", Award, "grades"),
  teacher("offline-grades", "Offline Grades", "/dashboard/teacher/offline-grades", "academic", FileSpreadsheet, "offlineGrades"),
  teacher("final-results", "Final Result", "/dashboard/teacher/records", "academic", FileCheck2, "records"),
  teacher("exams", "Exams & Quizzes", "/dashboard/teacher/exams&quizzes", "academic", FileCheck2, "exams"),
  teacher("timetable", "Timetable", "/dashboard/teacher/timetable", "academic", CalendarClock, "timetable"),
  teacher("reports", "Performance Reports", "/dashboard/teacher/reports", "academic", BarChart3, "reports"),

  teacher("linking-hub", "Linking Hub", "/dashboard/teacher/linking", "ecosystem", Share2, "linking"),
  teacher("ai-tools", "AI Tools", "/dashboard/teacher/ai-tools", "ecosystem", Brain, "aiTools"),
  teacher("resources", "Resources", "/dashboard/teacher/resources", "ecosystem", BookMarked, "resources"),
  teacher("documents", "Documents", "/dashboard/teacher/documents", "ecosystem", FileText, "documents"),

  teacher("messages", "Messages", "/dashboard/teacher/messages", "communication", MessageSquare, "messages"),
  teacher("notifications", "Notifications", "/dashboard/teacher/notifications", "communication", BellRing, "notifications"),

  teacher("profile", "My Profile", "/dashboard/teacher/profile", "account", UserCircle, "profile"),
  teacher("subscription", "Subscription", "/dashboard/teacher/billing", "account", CreditCard, "billing"),
  teacher("settings", "System Settings", "/dashboard/teacher/settings", "account", Settings, "settings"),
  teacher("support", "Help & Support", "/dashboard/teacher/support", "account", LifeBuoy, "support"),
];

// ---------------------------------------------------------------------------
// STUDENT — mirrors app/dashboard/student/components/app-sidebar.tsx
// (rendered group order: core, communication, profile, advanced)
// ---------------------------------------------------------------------------
const STUDENT_GROUPS = {
  core: "Learning",
  communication: "Communication",
  profile: "Account",
  advanced: "More Tools",
} as const;

function student(
  key: string,
  label: string,
  href: string,
  groupKey: keyof typeof STUDENT_GROUPS,
  icon: LucideIcon,
  featureKey: string
): DashboardSection {
  return { key, label, href, group: STUDENT_GROUPS[groupKey], groupKey, icon, featureKey };
}

export const STUDENT_DASHBOARD_SECTIONS: DashboardSection[] = [
  student("dashboard", "Dashboard", "/dashboard/student", "core", LayoutDashboard, "dashboard"),
  student("school-profile", "School Profile", "/dashboard/student/school-profile", "core", Building2, "schoolProfile"),
  student("classes", "Classes", "/dashboard/student/my-classes", "core", BookOpenCheck, "classes"),
  student("assignments", "Assignments", "/dashboard/student/assignments", "core", ClipboardList, "assignments"),
  student("grades", "Grades", "/dashboard/student/grades", "core", BarChart3, "results"),
  student("offline-grades", "Offline Grades", "/dashboard/student/offline-grades", "core", FileSpreadsheet, "offlineGrades"),
  student("final-results", "Final Results", "/dashboard/student/result/termly", "core", School, "results"),
  student("transcript", "Transcript", "/dashboard/student/transcript", "core", GraduationCap, "transcript"),
  student("exams", "Exams/Quizzes", "/dashboard/student/exams&quizzes", "core", FileCheck2, "exams"),
  student("attendance", "Attendance", "/dashboard/student/attendance", "core", CalendarDays, "attendance"),
  student("documents", "Documents", "/dashboard/student/documents", "core", FileText, "documents"),

  student("messages", "Messages", "/student/messages", "communication", MessageCircle, "messages"),
  student("linking-hub", "Linking Hub", "/dashboard/student/linking", "communication", Link2, "linking"),
  student("notifications", "Notifications", "/dashboard/student/notifications", "communication", BellRing, "notifications"),

  student("profile", "Profile", "/dashboard/student/profile", "profile", UserCircle, "profile"),
  student("settings", "Settings", "/dashboard/student/settings", "profile", Settings, "settings"),
  student("support", "Support", "/dashboard/student/support", "profile", LifeBuoy, "support"),
  student("subscription", "Subscription", "/dashboard/student/billing", "profile", CreditCard, "billing"),

  student("ai-study", "AI Study Assistant", "/student/ai-study", "advanced", Brain, "aiStudy"),
  student("timetable", "Timetable", "/student/timetable", "advanced", CalendarClock, "timetable"),
];

// ---------------------------------------------------------------------------
// PARENT — mirrors app/dashboard/parent/components/app-sidebar.tsx
// (rendered group order: core, monitoring, financial, advanced, profile)
// ---------------------------------------------------------------------------
const PARENT_GROUPS = {
  core: "Children's Progress",
  monitoring: "Monitoring & Communication",
  financial: "Financial & Resources",
  advanced: "Advanced Tools",
  profile: "Account Settings",
} as const;

function parent(
  key: string,
  label: string,
  href: string,
  groupKey: keyof typeof PARENT_GROUPS,
  icon: LucideIcon,
  featureKey: string
): DashboardSection {
  return { key, label, href, group: PARENT_GROUPS[groupKey], groupKey, icon, featureKey };
}

export const PARENT_DASHBOARD_SECTIONS: DashboardSection[] = [
  parent("dashboard", "Dashboard", "/dashboard/parent", "core", LayoutDashboard, "dashboard"),
  parent("children", "My Children", "/dashboard/parent/my-children", "core", Users, "children"),
  parent("school-profile", "School Profile", "/dashboard/parent/school-profile", "core", Building2, "schoolProfile"),
  parent("classes", "Class", "/dashboard/parent/class", "core", School, "classes"),
  parent("assignments", "Assignments", "/dashboard/parent/assignments", "core", ClipboardList, "assignments"),
  parent("exams", "Exams & Results", "/dashboard/parent/exams&results", "core", FileCheck2, "results"),
  parent("offline-grades", "Offline Results", "/dashboard/parent/offline-grades", "core", FileSpreadsheet, "offlineGrades"),
  parent("final-results", "Final Results", "/dashboard/parent/result/termly", "core", School, "results"),
  parent("performance", "Performance", "/dashboard/parent/performance", "core", BarChart3, "performance"),
  parent("attendance", "Attendance", "/dashboard/parent/attendance", "core", CalendarDays, "attendance"),

  parent("behavior", "Behavior & Remarks", "/dashboard/parent/behavior", "monitoring", Award, "behavior"),
  parent("messages", "Messages", "/dashboard/parent/messages", "monitoring", MessageSquare, "messages"),

  parent("subscription", "Subscription", "/dashboard/parent/billing", "financial", CreditCard, "billing"),
  parent("resources", "Resources", "/dashboard/parent/resources", "financial", BookMarked, "resources"),

  parent("ai-insights", "AI Insights", "/dashboard/parent/ai-insights", "advanced", Brain, "aiInsights"),
  parent("events", "Events & Timetable", "/dashboard/parent/events", "advanced", CalendarClock, "events"),

  parent("profile", "Profile", "/dashboard/parent/profile", "profile", UserCircle, "profile"),
  parent("settings", "Settings", "/dashboard/parent/settings", "profile", Settings, "settings"),
  parent("support", "Support", "/dashboard/parent/support", "profile", LifeBuoy, "support"),
];

/** Dashboard (sidebar) sections only, without the Getting Started entries. */
export const DASHBOARD_SECTIONS: Record<DashboardRole, DashboardSection[]> = {
  ADMIN: ADMIN_DASHBOARD_SECTIONS,
  TEACHER: TEACHER_DASHBOARD_SECTIONS,
  STUDENT: STUDENT_DASHBOARD_SECTIONS,
  PARENT: PARENT_DASHBOARD_SECTIONS,
};

/** Every section per role, in display order: Getting Started first, then the sidebar. */
export const ROLE_SECTIONS: Record<DashboardRole, RoleSection[]> = {
  ADMIN: [...gettingStartedSections("ADMIN"), ...ADMIN_DASHBOARD_SECTIONS],
  TEACHER: [...gettingStartedSections("TEACHER"), ...TEACHER_DASHBOARD_SECTIONS],
  STUDENT: [...gettingStartedSections("STUDENT"), ...STUDENT_DASHBOARD_SECTIONS],
  PARENT: [...gettingStartedSections("PARENT"), ...PARENT_DASHBOARD_SECTIONS],
};

export function getRoleSections(role: DashboardRole): RoleSection[] {
  return ROLE_SECTIONS[role];
}

export function findRoleSection(
  role: DashboardRole,
  sectionKey: string
): RoleSection | undefined {
  return ROLE_SECTIONS[role].find((section) => section.key === sectionKey);
}

/** Groups a role's sections by sidebar group, keeping sidebar order. */
export function groupRoleSections<T extends RoleSection>(
  sections: T[]
): { groupKey: string; group: string; sections: T[] }[] {
  const groups: { groupKey: string; group: string; sections: T[] }[] = [];
  for (const section of sections) {
    const last = groups[groups.length - 1];
    if (last && last.groupKey === section.groupKey) {
      last.sections.push(section);
    } else {
      groups.push({ groupKey: section.groupKey, group: section.group, sections: [section] });
    }
  }
  return groups;
}

/**
 * Every section key across all roles (for tutorials whose role is ALL), in first-seen order,
 * with the first section found for each key.
 */
export function getAllRoleSections(): RoleSection[] {
  const seen = new Map<string, RoleSection>();
  for (const role of DASHBOARD_ROLES) {
    for (const section of ROLE_SECTIONS[role]) {
      if (!seen.has(section.key)) seen.set(section.key, section);
    }
  }
  return Array.from(seen.values());
}

export function isDashboardRole(value: string): value is DashboardRole {
  return (DASHBOARD_ROLES as readonly string[]).includes(value);
}
