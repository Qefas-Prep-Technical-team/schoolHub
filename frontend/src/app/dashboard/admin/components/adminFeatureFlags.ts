// config/adminFeatureFlags.ts
export const ADMIN_FEATURE_FLAGS = {
  // === CORE MANAGEMENT ===
  overview: true,
  schoolProfile: true,
  team: true,
  teachers: true,
  students: true,
  deviceVerifications: true,
  invitations: true,
  classes: true,
  sessions: true,
  subdomain: true,
  records: true,

  // === ACADEMICS ===
  grades: true,
  offlineGrades: true,
  transcript: true,
  exams: true,
  assignments: true,
  attendance: true,
  library: false,
  departments: true,
  subjects: true,

  // === ADMINISTRATION ===
  finance: true,
  payments: true,
  transactionHistory: true,
  globalTransactions: true,
  billing: true,
  reports: false,

  // === COMMUNICATION ===
  communication: false,
  gallery: false,
  linkingHub: true,

  // === ADVANCED TOOLS ===
  aiTools: false,
  simulations: false,

  // === SETTINGS ===
  settings: true,
  support: false,
};

export type AdminFeatureFlagKey = keyof typeof ADMIN_FEATURE_FLAGS;

/**
 * RBAC: Which admin roles are allowed to see each nav item.
 * If a key is omitted, ALL roles can see it (no restriction).
 * SCHOOL_OWNER always sees everything.
 */
export type AdminRole = "SCHOOL_OWNER" | "PRINCIPAL" | "REGISTRAR" | "ACCOUNTANT" | "SUPPORT" | "ADMIN" | "SUPER_ADMIN";

export const ROLE_NAV_PERMISSIONS: Partial<Record<AdminFeatureFlagKey, AdminRole[]>> = {
  // Only owner & principal manage the team
  team: ["SCHOOL_OWNER", "PRINCIPAL", "ADMIN", "SUPER_ADMIN"],

  // School profile: owner and principal only
  schoolProfile: ["SCHOOL_OWNER", "PRINCIPAL", "ADMIN", "SUPER_ADMIN"],

  // Finance-related: owner, accountant, admin, super_admin
  finance: ["SCHOOL_OWNER", "ACCOUNTANT", "ADMIN", "SUPER_ADMIN"],
  payments: ["SCHOOL_OWNER", "ACCOUNTANT", "ADMIN", "SUPER_ADMIN"],
  transactionHistory: ["SCHOOL_OWNER", "ACCOUNTANT", "ADMIN", "SUPER_ADMIN"],
  billing: ["SCHOOL_OWNER", "ACCOUNTANT", "ADMIN", "SUPER_ADMIN"],

  // Academics-related: restrict from accountant
  grades: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  offlineGrades: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  transcript: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  exams: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  assignments: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  subjects: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  departments: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
  attendance: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],

  // Settings: owner only
  settings: ["SCHOOL_OWNER"],

  // Subdomain: owner only
  subdomain: ["SCHOOL_OWNER"],

  // Invitations: owner, principal, registrar
  invitations: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR"],

  // Records: owner, principal, registrar
  records: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR"],

  // Sessions: owner, principal
  sessions: ["SCHOOL_OWNER", "PRINCIPAL"],

  // Linking hub: owner, principal
  linkingHub: ["SCHOOL_OWNER", "PRINCIPAL"],

  // Student device verification: owner, principal, registrar, support (not accountant)
  deviceVerifications: ["SCHOOL_OWNER", "PRINCIPAL", "REGISTRAR", "SUPPORT"],
};

/**
 * Helper to check whether a given AdminRole is allowed to access a specific feature key.
 * SCHOOL_OWNER, ADMIN, and SUPER_ADMIN have full access by default.
 */
export function canAdminRoleAccessFeature(
  adminRole: AdminRole | string | undefined | null,
  featureKey?: AdminFeatureFlagKey,
): boolean {
  if (!featureKey) return true;
  if (
    !adminRole ||
    adminRole === "SCHOOL_OWNER" ||
    adminRole === "ADMIN" ||
    adminRole === "SUPER_ADMIN"
  ) {
    return true;
  }

  const allowedRoles = ROLE_NAV_PERMISSIONS[featureKey];
  if (!allowedRoles) return true;

  return allowedRoles.includes(adminRole as AdminRole);
}
