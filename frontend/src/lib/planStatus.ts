import type { PricingData, PricingTab } from "@/components/Types/Pricing";

export interface Subscription {
  /** Stored as the plan's type ("growth") in some places and its name ("Institutional Growth") in others. */
  plan?: string | null;
  subscriptionPlanId?: string | null;
  subscriptionEnd?: string | null;
  billingCycle?: string | null;
  isTrialActive?: boolean;
}

/**
 * How a plan on the pricing page relates to the one the user already has.
 * none: not related, so it can be bought.
 */
export type PlanStatus = "current" | "trial" | "switch-to-yearly" | "downgrade" | "none";

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const monthlyPrice = (tab: PricingTab) => Number(tab.pricing?.monthly ?? 0);

/** The plan in `tabs` the subscription is for. An expired subscription counts as the free plan. */
export function findCurrentPlan(
  subscription: Subscription | undefined,
  tabs: PricingTab[],
  allPlans: PricingData[],
): PricingTab | undefined {
  if (!subscription?.plan) return undefined;
  const freePlan = tabs.find((tab) => monthlyPrice(tab) === 0);
  const { plan, subscriptionPlanId, subscriptionEnd } = subscription;
  if (subscriptionEnd && new Date(subscriptionEnd) < new Date()) return freePlan;
  // The plan id is kept after a subscription expires, so "FREE" has to be checked before it.
  if (same(plan, "free")) return freePlan;

  const isMatch = (tab: PricingTab) =>
    (!!subscriptionPlanId && tab.id === subscriptionPlanId) || same(tab.name, plan) || same(tab.type, plan);
  const match = tabs.find(isMatch);
  if (match) return match;
  // New accounts can be on a free plan that is listed under an older category.
  const elsewhere = allPlans.flatMap((group) => group.tabs ?? []).find(isMatch);
  return elsewhere && monthlyPrice(elsewhere) === 0 ? freePlan : undefined;
}

export function getPlanStatus(
  tab: PricingTab,
  current: PricingTab | undefined,
  subscription: Subscription | undefined,
  viewedCycle: "monthly" | "yearly",
): PlanStatus {
  if (!current) return "none";
  if (tab.type !== current.type) return monthlyPrice(tab) < monthlyPrice(current) ? "downgrade" : "none";
  if (monthlyPrice(tab) === 0) return "current";
  if (subscription?.isTrialActive) return "trial";
  return viewedCycle === "yearly" && same(subscription?.billingCycle, "monthly") ? "switch-to-yearly" : "current";
}
