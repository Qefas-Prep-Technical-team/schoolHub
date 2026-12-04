import prisma, { withRetry } from "../config/database";
import { getOrLoad } from "./platform-cache";

/**
 * Cached readers for rarely-changing reference data. Each returns exactly what the
 * equivalent uncached Prisma call returned, so call sites keep the same shapes.
 * Cache entries are invalidated on every Prisma write to these models (see config/database.ts).
 * Returned objects are shared: do not mutate them.
 */

/** Every platform feature row (platform_features is small and read on most requests). */
export const getAllPlatformFeatures = () =>
  getOrLoad("PlatformFeature", "all", () =>
    withRetry(() => prisma.platformFeature.findMany(), "cache.platformFeature.findMany"),
  );

/** Same result as prisma.platformFeature.findUnique({ where: { featureKey } }). */
export const getPlatformFeatureByKey = async (featureKey: string) => {
  const features = await getAllPlatformFeatures();
  return features.find((f) => f.featureKey === featureKey) ?? null;
};

/** Same result as prisma.platformSettings.findUnique({ where: { key } }). */
export const getPlatformSetting = (key: string) =>
  getOrLoad("PlatformSettings", `key:${key}`, () =>
    withRetry(
      () => prisma.platformSettings.findUnique({ where: { key } }),
      "cache.platformSettings.findUnique",
    ),
  );

/** Same result as prisma.platformSettings.findMany({ where: { key: { startsWith: prefix } } }). */
export const getPlatformSettingsByPrefix = (prefix: string) =>
  getOrLoad("PlatformSettings", `prefix:${prefix}`, () =>
    withRetry(
      () => prisma.platformSettings.findMany({ where: { key: { startsWith: prefix } } }),
      "cache.platformSettings.findManyPrefix",
    ),
  );

/** Same result as prisma.planFeatureAccess.findUnique({ where: { planId_featureId } }). */
export const getPlanFeatureAccess = (planId: string, featureId: string) =>
  getOrLoad("PlanFeatureAccess", `${planId}:${featureId}`, () =>
    withRetry(
      () =>
        prisma.planFeatureAccess.findUnique({
          where: { planId_featureId: { planId, featureId } },
        }),
      "cache.planFeatureAccess.findUnique",
    ),
  );

/** Same result as prisma.subscriptionPlan.findUnique({ where: { id } }). */
export const getSubscriptionPlanById = (id: string) =>
  getOrLoad("SubscriptionPlan", `id:${id}`, () =>
    withRetry(
      () => prisma.subscriptionPlan.findUnique({ where: { id } }),
      "cache.subscriptionPlan.findUnique",
    ),
  );

/** Same result as findUnique({ where: { id }, include: { featureAccess: { include: { feature: true } } } }). */
export const getSubscriptionPlanWithFeatures = (id: string) =>
  getOrLoad("SubscriptionPlan", `withFeatures:${id}`, () =>
    withRetry(
      () =>
        prisma.subscriptionPlan.findUnique({
          where: { id },
          include: { featureAccess: { include: { feature: true } } },
        }),
      "cache.subscriptionPlan.findUniqueWithFeatures",
    ),
  );

/** Active plans with their feature access, ordered by sortOrder (pricing pages). */
export const getActivePlansWithFeatures = () =>
  getOrLoad("SubscriptionPlan", "activeWithFeatures", () =>
    withRetry(
      () =>
        prisma.subscriptionPlan.findMany({
          where: { isActive: true },
          include: { featureAccess: { include: { feature: true } } },
          orderBy: { sortOrder: "asc" },
        }),
      "cache.subscriptionPlan.findManyActive",
    ),
  );

/** Same result as prisma.school.findUnique({ where: { id } }). */
export const getSchoolById = (id: string) =>
  getOrLoad("School", `id:${id}`, () =>
    withRetry(() => prisma.school.findUnique({ where: { id } }), "cache.school.findUnique"),
  );

/** Resolves a school UUID or tenantId to the canonical school id (null if none). */
export const resolveSchoolIdCached = (schoolIdOrTenantId: string) =>
  getOrLoad("School", `resolve:${schoolIdOrTenantId}`, async () => {
    const school = await withRetry(
      () =>
        prisma.school.findFirst({
          where: { OR: [{ id: schoolIdOrTenantId }, { tenantId: schoolIdOrTenantId }] },
          select: { id: true },
        }),
      "cache.school.resolveId",
    );
    return school ? school.id : null;
  });
