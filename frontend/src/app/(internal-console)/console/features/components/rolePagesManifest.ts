import {
  PARENT_DASHBOARD_SECTIONS,
  STUDENT_DASHBOARD_SECTIONS,
  TEACHER_DASHBOARD_SECTIONS,
  type DashboardSection,
} from "@/lib/navigation/roleSections";

export interface RolePageManifestItem {
  featureKey: string;
  label: string;
  href: string;
  section: string;
  description: string;
}

/**
 * Pages, labels, links and order come from the shared role sections
 * (`lib/navigation/roleSections.ts`), which the dashboard sidebars also use, so this
 * manifest cannot drift from the sidebars. Only the descriptions live here, keyed by
 * section key.
 */
function buildManifest(
  sections: DashboardSection[],
  descriptions: Record<string, string>
): RolePageManifestItem[] {
  return sections.map((section) => ({
    featureKey: section.featureKey,
    label: section.label,
    href: section.href,
    section: section.group,
    description: descriptions[section.key] ?? "",
  }));
}

const TEACHER_DESCRIPTIONS: Record<string, string> = {
  dashboard: "Teacher home portal with attendance stats, recent activity, and timetable",
  "school-profile": "Institutional profile, leadership, and grading system of the currently selected school",
  students: "List of students enrolled across assigned classes and cohorts",
  parents: "Parent directory with contact info and linkage status for enrolled students",
  classes: "Assigned class arms, subjects, and classroom roster controls",
  subjects: "Assigned syllabus subjects, topics, and lesson plan outlines",
  assignments: "Homework creation, student submissions, and grading ledger",
  grades: "Continuous assessment scores, exam grades, and gradebook management",
  "offline-grades": "Offline score entry and bulk CSV spreadsheet synchronization",
  "final-results": "Termly report cards, cumulative rankings, and remarks",
  exams: "Online exam builder, multiple-choice questions, and timed quizzes",
  timetable: "Weekly teaching schedule, classroom allocations, and period hours",
  reports: "Class-wide academic performance trends and grade distributions",
  "linking-hub": "Parent linking validation, invitations, and school association",
  "ai-tools": "AI question generator, essay marking assistant, and lesson planners",
  resources: "Curriculum textbooks, media files, and supplementary teaching material",
  documents: "Uploaded school files, templates, and syllabus documents",
  messages: "Direct messaging with parents, colleagues, and school administrators",
  notifications: "Institutional notices, submission alerts, and urgent reminders",
  profile: "Personal biographical information, qualifications, and credentials",
  subscription: "Teacher personal portal plan and premium features tier",
  settings: "Password, multi-factor authentication, and notifications preferences",
  support: "Help center, tutorials, and support ticket submissions",
};

const STUDENT_DESCRIPTIONS: Record<string, string> = {
  dashboard: "Student overview with upcoming exams, GPA summary, and assignments",
  "school-profile": "Institutional profile, leadership, and academic configuration of your connected school",
  classes: "Enrolled class subjects, assigned teachers, and lesson topics",
  assignments: "Assigned homework, due dates, project instructions, and submissions",
  grades: "Assessment marks and continuous evaluation scores",
  "offline-grades": "Archived paper exam scores and verified offline marks",
  "final-results": "Termly report cards and end-of-term results",
  transcript: "Official academic cumulative transcript and institutional records",
  exams: "Online computer-based tests, timed exams, and practice quizzes",
  attendance: "Personal attendance ledger, check-in history, and absence tracking",
  documents: "Curriculum guides, school notices, and downloadable certificates",
  messages: "Direct messages with teachers and classmates",
  "linking-hub": "Connection status with parents and institutional school association",
  notifications: "Exam schedules, grade publication alerts, and deadline notices",
  profile: "Student identity profile, photo, enrollment code, and student card",
  settings: "Security settings, active devices, and display preferences",
  support: "Student help guide and customer support assistance",
  subscription: "Student study access tier, quota limits, and AI tokens",
  "ai-study": "AI study assistant for explanations, revision, and practice questions",
  timetable: "Weekly class timetable and period schedule",
};

const PARENT_DESCRIPTIONS: Record<string, string> = {
  dashboard: "Aggregated overview of linked children, school announcements, and fees",
  children: "Linked children profiles, class cohorts, and linked status",
  "school-profile": "Institutional profile, leadership, and contact details of your selected child's school",
  classes: "Children's teachers, class schedule, and curriculum subjects",
  assignments: "Homework status, submission deadlines, and teacher comments",
  exams: "Exam scores and academic evaluations",
  "offline-grades": "Manual paper exam reconciliations and verified scores",
  "final-results": "Termly report cards and end-of-term results",
  performance: "Multi-term progress charts, strengths, and area-of-focus insights",
  attendance: "Real-time daily attendance tracking and absence notifications",
  behavior: "Teacher remarks, conduct records, and behaviour notes",
  messages: "Direct messages with teachers and the school",
  subscription: "Parent portal plan, school tuition payments, and receipts",
  resources: "Educational parenting guides, school documents, and handbooks",
  "ai-insights": "AI learning summaries, progress alerts, and personalized tutoring tips",
  events: "School events calendar and children's timetable",
  profile: "Parent biographical contact details and verification credentials",
  settings: "Account security, active device sessions, and notifications",
  support: "Help desk, inquiry tickets, and parent assistance",
};

// TEACHER DASHBOARD PAGES
export const TEACHER_PAGES_MANIFEST: RolePageManifestItem[] = buildManifest(
  TEACHER_DASHBOARD_SECTIONS,
  TEACHER_DESCRIPTIONS
);

// STUDENT DASHBOARD PAGES
export const STUDENT_PAGES_MANIFEST: RolePageManifestItem[] = buildManifest(
  STUDENT_DASHBOARD_SECTIONS,
  STUDENT_DESCRIPTIONS
);

// PARENT DASHBOARD PAGES
export const PARENT_PAGES_MANIFEST: RolePageManifestItem[] = buildManifest(
  PARENT_DASHBOARD_SECTIONS,
  PARENT_DESCRIPTIONS
);
