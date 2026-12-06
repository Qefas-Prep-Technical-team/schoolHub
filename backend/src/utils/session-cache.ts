import { LRUCache } from "lru-cache";

/**
 * Short-lived (30s) caches for the auth middleware's per-request lookups.
 *
 * - Only successful lookups are cached; a missing/inactive user or a missing session is
 *   always re-checked against the database.
 * - Entries for a user are dropped on logout and on every Prisma write to refresh_tokens or
 *   to the user tables (token rotation/revocation, password change, deactivation) through the
 *   write hook in config/database.ts, so revocation takes effect on this instance immediately.
 * - A per-user generation counter stops a lookup that raced with an invalidation from
 *   re-caching the pre-write result.
 * - Other instances may keep a cached entry for at most AUTH_CACHE_TTL_MS.
 */

export const AUTH_CACHE_TTL_MS = 30_000;
const MAX_ENTRIES = 10_000;

export interface CachedAuthUser {
  schoolId?: string;
  tenantId?: string;
  name?: string;
  email?: string;
  role?: string;
  adminRole?: string;
  /** Exam Hall Mode account lock (students only): exam id and lock end in epoch ms. */
  examLockExamId?: string;
  examLockUntil?: number;
}

const userCache = new LRUCache<string, CachedAuthUser>({ max: MAX_ENTRIES, ttl: AUTH_CACHE_TTL_MS });
const sessionCache = new LRUCache<string, true>({ max: MAX_ENTRIES, ttl: AUTH_CACHE_TTL_MS });

// Generations outlive cache entries comfortably (lookups finish well within this window).
const userGenerations = new LRUCache<string, number>({ max: 50_000, ttl: 5 * 60_000 });
let globalGeneration = 0;

export type AuthCacheToken = { userGen: number; globalGen: number };

/** Capture before a DB lookup; pass to the setter so stale results are not cached. */
export function authCacheToken(userId: string): AuthCacheToken {
  return { userGen: userGenerations.get(userId) ?? 0, globalGen: globalGeneration };
}

function isCurrent(userId: string, token: AuthCacheToken): boolean {
  return token.globalGen === globalGeneration && token.userGen === (userGenerations.get(userId) ?? 0);
}

const userKey = (userId: string, userType: string) => `${userId}:${userType}`;
const sessionKey = (userId: string, deviceModel?: string) => `${userId}:${deviceModel ?? ""}`;

export function getCachedAuthUser(userId: string, userType: string): CachedAuthUser | undefined {
  return userCache.get(userKey(userId, userType));
}

export function setCachedAuthUser(
  userId: string,
  userType: string,
  data: CachedAuthUser,
  token: AuthCacheToken,
): void {
  if (isCurrent(userId, token)) userCache.set(userKey(userId, userType), data);
}

export function hasCachedSession(userId: string, deviceModel?: string): boolean {
  return sessionCache.get(sessionKey(userId, deviceModel)) === true;
}

export function setCachedSession(userId: string, deviceModel: string | undefined, token: AuthCacheToken): void {
  if (isCurrent(userId, token)) sessionCache.set(sessionKey(userId, deviceModel), true);
}

/** Drops every cached user/session entry for one user (all user types and devices). */
export function invalidateUserAuthCache(userId: string): void {
  userGenerations.set(userId, (userGenerations.get(userId) ?? 0) + 1);
  const prefix = `${userId}:`;
  for (const k of userCache.keys()) if (k.startsWith(prefix)) userCache.delete(k);
  for (const k of sessionCache.keys()) if (k.startsWith(prefix)) sessionCache.delete(k);
}

/** Drops everything (used when a write's affected users cannot be determined). */
export function invalidateAllAuthCache(): void {
  globalGeneration++;
  userCache.clear();
  sessionCache.clear();
}
