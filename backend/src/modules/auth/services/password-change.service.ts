import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import prisma, { withRetry } from "../../../config/database";

export interface ChangePasswordParams {
  userId: string;
  userType: string;
  currentPassword?: string | null;
  newPassword: string;
}

export interface ChangePasswordResult {
  status: number;
  success: boolean;
  message: string;
  data?: {
    hasPassword: boolean;
    mode: "set" | "change";
  };
}

interface PasswordUserRecord {
  id: string;
  password: string | null;
}

async function findUserPasswordRecord(
  userId: string,
  userType: string
): Promise<{ record: PasswordUserRecord | null; validRole: boolean }> {
  switch (userType) {
    case UserRole.STUDENT:
      return {
        validRole: true,
        record: await withRetry(
          () =>
            prisma.student.findUnique({
              where: { id: userId },
              select: { id: true, password: true },
            }),
          "changePassword_student_findUnique"
        ),
      };
    case UserRole.TEACHER:
      return {
        validRole: true,
        record: await withRetry(
          () =>
            prisma.teacher.findUnique({
              where: { id: userId },
              select: { id: true, password: true },
            }),
          "changePassword_teacher_findUnique"
        ),
      };
    case UserRole.ADMIN:
    case "SUPER_ADMIN":
      return {
        validRole: true,
        record: await withRetry(
          () =>
            prisma.admin.findUnique({
              where: { id: userId },
              select: { id: true, password: true },
            }),
          "changePassword_admin_findUnique"
        ),
      };
    case UserRole.PARENT:
      return {
        validRole: true,
        record: await withRetry(
          () =>
            prisma.parent.findUnique({
              where: { id: userId },
              select: { id: true, password: true },
            }),
          "changePassword_parent_findUnique"
        ),
      };
    default:
      return { validRole: false, record: null };
  }
}

async function updateUserPasswordRecord(
  userId: string,
  userType: string,
  hashedPassword: string
): Promise<void> {
  const data = { password: hashedPassword };
  switch (userType) {
    case UserRole.STUDENT:
      await withRetry(
        () => prisma.student.update({ where: { id: userId }, data }),
        "changePassword_student_update"
      );
      break;
    case UserRole.TEACHER:
      await withRetry(
        () => prisma.teacher.update({ where: { id: userId }, data }),
        "changePassword_teacher_update"
      );
      break;
    case UserRole.ADMIN:
    case "SUPER_ADMIN":
      await withRetry(
        () => prisma.admin.update({ where: { id: userId }, data }),
        "changePassword_admin_update"
      );
      break;
    case UserRole.PARENT:
      await withRetry(
        () => prisma.parent.update({ where: { id: userId }, data }),
        "changePassword_parent_update"
      );
      break;
  }
}

/**
 * Supports both:
 * 1) Changing an existing password (requires and verifies currentPassword)
 * 2) Setting an initial password for social-login (Google/Facebook) accounts that have no password yet
 */
export async function changeOrSetUserPasswordService({
  userId,
  userType,
  currentPassword,
  newPassword,
}: ChangePasswordParams): Promise<ChangePasswordResult> {
  const { validRole, record: user } = await findUserPasswordRecord(userId, userType);

  if (!validRole) {
    return { status: 400, success: false, message: "Invalid user role" };
  }

  if (!user) {
    return { status: 404, success: false, message: "User not found" };
  }

  const isSettingInitialPassword = !user.password;

  if (!isSettingInitialPassword) {
    if (!currentPassword || !currentPassword.trim()) {
      return {
        status: 400,
        success: false,
        message: "Current password is required",
      };
    }

    const match = await bcrypt.compare(currentPassword, user.password as string);
    if (!match) {
      return {
        status: 400,
        success: false,
        message: "Incorrect current password",
      };
    }
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await updateUserPasswordRecord(userId, userType, hashedPassword);

  return {
    status: 200,
    success: true,
    message: isSettingInitialPassword
      ? "Password set successfully! You can now also sign in with your email and password."
      : "Password changed successfully",
    data: {
      hasPassword: true,
      mode: isSettingInitialPassword ? "set" : "change",
    },
  };
}
