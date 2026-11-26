import {
  Building2,
  BookOpen,
  GraduationCap,
  Users,
  Compass,
  type LucideIcon,
} from "lucide-react";
import type { UserRoleCategory } from "@/lib/tutorials/tutorialData";

export interface RoleVisualConfig {
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  pillClass: string;
  accentText: string;
  iconBg: string;
  ringClass: string;
}

export const ROLE_VISUALS: Record<UserRoleCategory, RoleVisualConfig> = {
  ALL: {
    label: "All Roles",
    shortLabel: "All",
    icon: Compass,
    pillClass:
      "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
    accentText: "text-blue-600 dark:text-blue-400",
    iconBg: "bg-blue-600 text-white",
    ringClass: "ring-blue-500/20",
  },
  ADMIN: {
    label: "School Admins",
    shortLabel: "School Admin",
    icon: Building2,
    pillClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    accentText: "text-indigo-600 dark:text-indigo-400",
    iconBg: "bg-indigo-600 text-white",
    ringClass: "ring-indigo-500/20",
  },
  TEACHER: {
    label: "Teachers",
    shortLabel: "Teacher",
    icon: BookOpen,
    pillClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    accentText: "text-emerald-600 dark:text-emerald-400",
    iconBg: "bg-emerald-600 text-white",
    ringClass: "ring-emerald-500/20",
  },
  STUDENT: {
    label: "Students",
    shortLabel: "Student",
    icon: GraduationCap,
    pillClass:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    accentText: "text-rose-600 dark:text-rose-400",
    iconBg: "bg-rose-600 text-white",
    ringClass: "ring-rose-500/20",
  },
  PARENT: {
    label: "Parents",
    shortLabel: "Parent",
    icon: Users,
    pillClass:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    accentText: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-500 text-white",
    ringClass: "ring-amber-500/20",
  },
};

export function getRoleVisual(role: string): RoleVisualConfig {
  if (role in ROLE_VISUALS) {
    return ROLE_VISUALS[role as UserRoleCategory];
  }
  return ROLE_VISUALS.ALL;
}

