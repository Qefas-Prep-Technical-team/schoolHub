import { LRUCache } from "lru-cache";

/**
 * Small in-process TTL cache for rarely-changing reference data
 * (platform features/settings, subscription plans, plan feature access, School rows).
 *
 * - Never cache user records, sessions or refresh tokens here: stale values there are a security risk.
 * - Every Prisma write to a cached model invalidates its namespace (see config/database.ts),
 *   so the TTL only bounds staleness for writes made outside this process (other instances, SQL editor).
 * - Cached values are shared between callers: treat them as read-only.
 */

export type CacheNamespace =
  | "School"
  | "PlatformFeature"
  | "PlatformSettings"
  | "SubscriptionPlan"
  | "PlanFeatureAccess"
  | "SubjectExamQuestion"
  // Exam Hall Mode (modules/exam-hall): supervised exam settings and the answer-free paper set.
  | "HallExam"
  | "HallPaperSet";

const DEFAULT_TTL_MS = 60_000;

// Values are boxed so that `null` ("row does not exist") can be cached too.
type Box = { v: unknown };

const store = new LRUCache<string, Box>({ max: 5_000, ttl: DEFAULT_TTL_MS });
const inflight = new Map<string, Promise<unknown>>();
const generations = new Map<CacheNamespace, number>();

const genOf = (ns: CacheNamespace) => generations.get(ns) ?? 0;

/**
 * Returns the cached value for (namespace, key) or loads it once, sharing a single
 * in-flight load between concurrent callers. A load that races with an invalidation
 * is returned to its caller but not stored, so stale data never outlives a write.
 */
export async function getOrLoad<T>(
  ns: CacheNamespace,
  key: string,
  loader: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<T> {
  const fullKey = `${ns}:${key}`;
  const hit = store.get(fullKey);
  if (hit) return hit.v as T;

  const pending = inflight.get(fullKey);
  if (pending) return pending as Promise<T>;

  const startGen = genOf(ns);
  const load = (async () => {
    try {
      const value = await loader();
      if (genOf(ns) === startGen) store.set(fullKey, { v: value }, { ttl: ttlMs });
      return value;
    } finally {
      inflight.delete(fullKey);
    }
  })();
  inflight.set(fullKey, load);
  return load;
}

export function invalidateNamespace(ns: CacheNamespace): void {
  generations.set(ns, genOf(ns) + 1);
  const prefix = `${ns}:`;
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) store.delete(k);
  }
  for (const k of inflight.keys()) {
    if (k.startsWith(prefix)) inflight.delete(k);
  }
}

// Platform reference tables reference each other (nested writes, cascades), so a write
// to any of them clears all of them. They are tiny and rarely written.
const PLATFORM_GROUP: CacheNamespace[] = [
  "PlatformFeature",
  "PlatformSettings",
  "SubscriptionPlan",
  "PlanFeatureAccess",
];

/** Called by the Prisma write hook with the Prisma model name of the written model. */
export function invalidateForModel(model: string | undefined): void {
  if (!model) return;
  if (model === "School") {
    invalidateNamespace("School");
  } else if ((PLATFORM_GROUP as string[]).includes(model)) {
    PLATFORM_GROUP.forEach(invalidateNamespace);
  } else if (model === "SubjectExamQuestion" || model === "SubjectExamPaper") {
    // Paper writes can delete/move questions through nested writes, so they clear it too.
    invalidateNamespace("SubjectExamQuestion");
    invalidateNamespace("HallPaperSet");
    invalidateNamespace("HallExam");
  } else if (model === "Exam" || model === "ExamDepartment" || model === "ExamSubjectPaper") {
    invalidateNamespace("HallExam");
    invalidateNamespace("HallPaperSet");
  }
}

export const CACHED_MODELS = new Set<string>([
  "School",
  ...PLATFORM_GROUP,
  "SubjectExamQuestion",
  "SubjectExamPaper",
  "Exam",
  "ExamDepartment",
  "ExamSubjectPaper",
]);
