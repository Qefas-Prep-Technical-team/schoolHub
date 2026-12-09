import type { LucideIcon } from "lucide-react";
import { ADMIN_DASHBOARD_SECTIONS } from "@/lib/navigation/roleSections";
import {
  ADMIN_FEATURE_FLAGS,
  AdminFeatureFlagKey,
  AdminRole,
  ROLE_NAV_PERMISSIONS,
  canAdminRoleAccessFeature,
} from "./adminFeatureFlags";

export interface AdminMenuItem {
  icon: LucideIcon;
  label: string;
  href: string;
  featureKey: AdminFeatureFlagKey;
  section?: string;
}

/**
 * Built from the shared role sections (`lib/navigation/roleSections.ts`) so the sidebar,
 * the console page manifests and the tutorials library list the same pages in the same order.
 */
export const adminMenuItems: AdminMenuItem[] = ADMIN_DASHBOARD_SECTIONS.map((section) => ({
  icon: section.icon,
  label: section.label,
  href: section.href,
  featureKey: section.featureKey as AdminFeatureFlagKey,
  section: section.groupKey,
}));

export const SECTION_TITLES = {
  core: "Core Management",
  academics: "Academics",
  administration: "Administration",
  communication: "Communication",
  advanced: "Advanced Tools",
  settings: "Settings",
} as const;

export function buildAdminMenuSections(params: {
  dynamicFeatures?: Record<string, boolean> | null;
  publicPlatformSettings?: Record<string, unknown> | null;
  adminRole?: AdminRole | string | null;
}) {
  const { dynamicFeatures, publicPlatformSettings, adminRole } = params;
  const currentFeatures = { ...ADMIN_FEATURE_FLAGS, ...(dynamicFeatures || {}) };
  const role = adminRole as AdminRole | undefined;

  let customVisibility: Record<string, boolean> = {};
  try {
    if (publicPlatformSettings?.admin_pages_visibility) {
      customVisibility = JSON.parse(
        publicPlatformSettings.admin_pages_visibility as string,
      );
    }
  } catch {
    // ignore parse error
  }

  let customRolePermissions: Record<string, AdminRole[]> = {};
  try {
    if (publicPlatformSettings?.admin_role_permissions) {
      customRolePermissions = JSON.parse(
        publicPlatformSettings.admin_role_permissions as string,
      );
    }
  } catch {
    // ignore parse error
  }

  const filtered = adminMenuItems.filter((item) => {
    if (customVisibility[item.featureKey] === false) {
      return false;
    }

    if (item.featureKey === "finance") {
      if (customVisibility["finance"] === false) return false;
    } else {
      const isExplicitlyVisible = customVisibility[item.featureKey] === true;
      if (
        !isExplicitlyVisible &&
        !(currentFeatures as Record<string, boolean>)[item.featureKey]
      ) {
        return false;
      }
    }

    if (customRolePermissions[item.featureKey]) {
      const allowedCustom = customRolePermissions[item.featureKey];
      if (role && !allowedCustom.includes(role)) {
        if (role !== "SCHOOL_OWNER" && role !== "SUPER_ADMIN") {
          return false;
        }
      }
      return true;
    }

    return canAdminRoleAccessFeature(role, item.featureKey);
  });

  return {
    core: filtered.filter((item) => item.section === "core"),
    academics: filtered.filter((item) => item.section === "academics"),
    administration: filtered.filter((item) => item.section === "administration"),
    communication: filtered.filter((item) => item.section === "communication"),
    advanced: filtered.filter((item) => item.section === "advanced"),
    settings: filtered.filter((item) => item.section === "settings"),
  };
}

