/**
 * Prisma `omit` sets for user relations that are returned in API responses.
 * They drop credentials and one-time secrets while keeping every other column,
 * so response shapes stay the same apart from these fields.
 */
export const STUDENT_SAFE_OMIT = {
  password: true,
  twoFactorSecret: true,
  invitationToken: true,
  emailVerificationCode: true,
} as const;

export const TEACHER_SAFE_OMIT = {
  password: true,
  twoFactorSecret: true,
  invitationToken: true,
  emailVerificationCode: true,
} as const;

export const PARENT_SAFE_OMIT = {
  password: true,
  twoFactorSecret: true,
  emailVerificationCode: true,
} as const;
