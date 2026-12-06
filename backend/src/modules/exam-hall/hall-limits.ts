import { LRUCache } from "lru-cache";

/**
 * In-memory rate limits for the public Hall entry endpoints (no database work).
 * Per backend instance; that is enough to stop guessing, since each guess also needs
 * the 6-digit code that changes every 10 minutes.
 *
 * Limits are generous per IP because a whole school lab can share one public IP.
 */

type Counter = { count: number; resetAt: number };
const counters = new LRUCache<string, Counter>({ max: 50_000, ttl: 15 * 60 * 1000 });

export const hitLimit = (
  key: string,
  max: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } => {
  const now = Date.now();
  const existing = counters.get(key);
  if (!existing || existing.resetAt <= now) {
    counters.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  existing.count += 1;
  if (existing.count > max) {
    return { allowed: false, retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
};

export const LIMITS = {
  ipWindowMs: 5 * 60 * 1000,
  ipMax: 1_000,
  codeWindowMs: 5 * 60 * 1000,
  identifyPerCodeMax: 30,
  enterPerCodeMax: 40,
  pollWindowMs: 60 * 1000,
  pollMax: 30,
};

// ─── Wrong access codes: 5 per student per exam → 5-minute lock ──────────────

export const WRONG_CODE_MAX = 5;
export const WRONG_CODE_LOCK_MS = 5 * 60 * 1000;

type WrongCodes = { count: number; lockedUntil: number };
const wrongCodes = new LRUCache<string, WrongCodes>({ max: 50_000, ttl: 30 * 60 * 1000 });
const wrongKey = (examId: string, studentKey: string) => `${examId}:${studentKey}`;

/** Seconds left on a wrong-code lock, or 0. */
export const wrongCodeLockSeconds = (examId: string, studentKey: string): number => {
  const entry = wrongCodes.get(wrongKey(examId, studentKey));
  if (!entry || entry.lockedUntil <= Date.now()) return 0;
  return Math.ceil((entry.lockedUntil - Date.now()) / 1000);
};

/** Records a wrong code. Returns true exactly when this guess triggers a new lock. */
export const recordWrongCode = (examId: string, studentKey: string): { count: number; justLocked: boolean } => {
  const key = wrongKey(examId, studentKey);
  const now = Date.now();
  const entry = wrongCodes.get(key) ?? { count: 0, lockedUntil: 0 };
  if (entry.lockedUntil && entry.lockedUntil <= now) {
    entry.count = 0;
    entry.lockedUntil = 0;
  }
  entry.count += 1;
  let justLocked = false;
  if (entry.count >= WRONG_CODE_MAX && !entry.lockedUntil) {
    entry.lockedUntil = now + WRONG_CODE_LOCK_MS;
    justLocked = true;
  }
  wrongCodes.set(key, entry);
  return { count: entry.count, justLocked };
};

export const clearWrongCodes = (examId: string, studentKey: string) => {
  wrongCodes.delete(wrongKey(examId, studentKey));
};
