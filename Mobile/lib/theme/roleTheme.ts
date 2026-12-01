/**
 * Mobile mirror of frontend/src/lib/theme/roleTheme.ts.
 * Same role → colour mapping (admin blue, teacher emerald, student pink, parent orange).
 */

export type AppRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface RoleTheme {
  role: AppRole;
  label: string;
  portalName: string;
  primary: string; // 600
  accent: string; // 500
  light: string; // 400 (dark-mode text)
  soft: string; // 50 (light badge bg)
  border: string; // 200
  deep: string; // 900
  gradient: readonly [string, string];
}

export const ROLE_THEMES: Record<AppRole, RoleTheme> = {
  admin: {
    role: 'admin',
    label: 'School Admin',
    portalName: 'School Admin Portal',
    primary: '#2563eb',
    accent: '#3b82f6',
    light: '#60a5fa',
    soft: '#eff6ff',
    border: '#bfdbfe',
    deep: '#1e3a8a',
    gradient: ['#2563eb', '#4f46e5'],
  },
  teacher: {
    role: 'teacher',
    label: 'Teacher',
    portalName: 'Teacher Portal',
    primary: '#059669',
    accent: '#10b981',
    light: '#34d399',
    soft: '#ecfdf5',
    border: '#a7f3d0',
    deep: '#064e3b',
    gradient: ['#059669', '#0d9488'],
  },
  student: {
    role: 'student',
    label: 'Student',
    portalName: 'Student Portal',
    primary: '#db2777',
    accent: '#ec4899',
    light: '#f472b6',
    soft: '#fdf2f8',
    border: '#fbcfe8',
    deep: '#831843',
    gradient: ['#db2777', '#f43f5e'],
  },
  parent: {
    role: 'parent',
    label: 'Parent',
    portalName: 'Parent Portal',
    primary: '#ea580c',
    accent: '#f97316',
    light: '#fb923c',
    soft: '#fff7ed',
    border: '#fed7aa',
    deep: '#7c2d12',
    gradient: ['#ea580c', '#f59e0b'],
  },
};

/** Accepts backend roles ("ADMIN", "School Admin", "TEACHER"…) or app roles. */
export function toAppRole(role?: string | null): AppRole | null {
  const r = (role || '').toLowerCase().replace(/[_\s-]/g, '');
  if (r === 'admin' || r === 'schooladmin' || r === 'school') return 'admin';
  if (r === 'teacher') return 'teacher';
  if (r === 'student') return 'student';
  if (r === 'parent') return 'parent';
  return null;
}

/** Background gradient used by the mobile auth screens (login, verification…). */
export function getAuthBackground(role: string | null | undefined, isDark: boolean): readonly [string, string, ...string[]] {
  const r = toAppRole(role) ?? 'admin';
  if (isDark) {
    return ({ student: ['#831843', '#020617'], teacher: ['#064e3b', '#020617'], parent: ['#7c2d12', '#020617'], admin: ['#1e3a8a', '#020617'] } as const)[r];
  }
  return ({
    student: ['#fbcfe8', '#fdf2f8', '#ffffff'],
    teacher: ['#a7f3d0', '#f0fdf4', '#ffffff'],
    parent: ['#fed7aa', '#fff7ed', '#ffffff'],
    admin: ['#bae6fd', '#f0f9ff', '#ffffff'],
  } as const)[r];
}

export function getRoleTheme(role?: string | null): RoleTheme {
  return ROLE_THEMES[toAppRole(role) ?? 'admin'];
}
