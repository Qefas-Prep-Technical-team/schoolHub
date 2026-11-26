import { PricingData, PricingTab } from "../components/Types/Pricing";

function getSortableMonthlyPrice(tab: PricingTab): number {
  if (tab.type?.toLowerCase() === "free") return 0;
  return Number(tab.pricing?.monthly ?? 0);
}

function getSortableYearlyPrice(tab: PricingTab): number {
  if (tab.type?.toLowerCase() === "free") return 0;
  return Number(tab.pricing?.yearly ?? 0);
}

/**
 * Resolver for frontend pricing data.
 * Returns live API data with every category's plans consistently sorted
 * in ascending price order (Free -> lower tiers -> higher tiers).
 */
export const pricingResolver = (apiData: unknown): PricingData[] => {
  if (!Array.isArray(apiData) || apiData.length === 0) {
    return [];
  }

  return (apiData as PricingData[]).map((group) => ({
    ...group,
    tabs: Array.isArray(group.tabs)
      ? [...group.tabs].sort((a, b) => {
          const monthlyDiff =
            getSortableMonthlyPrice(a) - getSortableMonthlyPrice(b);
          if (monthlyDiff !== 0) return monthlyDiff;
          return getSortableYearlyPrice(a) - getSortableYearlyPrice(b);
        })
      : [],
  }));
};

/**
 * Computes exact yearly savings relative to 12 monthly payments.
 * Returns null if the plan is free or does not offer a yearly discount.
 */
export function computeYearlySavings(pricing?: {
  monthly?: number;
  yearly?: number;
}): { percentLabel: string; percentValue: number; monthsFree: number | null } | null {
  const monthly = Number(pricing?.monthly ?? 0);
  const yearly = Number(pricing?.yearly ?? 0);

  if (monthly <= 0 || yearly <= 0) return null;

  const annualAtMonthly = monthly * 12;
  if (yearly >= annualAtMonthly) return null;

  const rawPercent = ((annualAtMonthly - yearly) / annualAtMonthly) * 100;
  const roundedOneDecimal = Math.round(rawPercent * 10) / 10;
  const percentLabel = Number.isInteger(roundedOneDecimal)
    ? `${roundedOneDecimal}%`
    : `${roundedOneDecimal.toFixed(1)}%`;

  const rawMonthsFree = (annualAtMonthly - yearly) / monthly;
  const roundedMonths = Math.round(rawMonthsFree);
  const monthsFree =
    roundedMonths >= 1 && Math.abs(rawMonthsFree - roundedMonths) < 0.05
      ? roundedMonths
      : null;

  return {
    percentLabel,
    percentValue: roundedOneDecimal,
    monthsFree,
  };
}

/**
 * Summarizes the yearly billing discount across a set of pricing groups
 * for toggle badges and promotional pills so copy always matches live plan math.
 */
export function summarizeYearlySavings(apiData: unknown): {
  fullCopy: string;
  badgeCopy: string | null;
} {
  const resolved = pricingResolver(apiData);
  const discounts = resolved.flatMap((group) =>
    group.tabs
      .map((tab) => computeYearlySavings(tab.pricing))
      .filter((s): s is NonNullable<typeof s> => s !== null)
  );

  if (discounts.length === 0) {
    return {
      fullCopy: "Save with yearly billing",
      badgeCopy: null,
    };
  }

  const uniquePercents = Array.from(new Set(discounts.map((d) => d.percentValue)));
  const maxDiscount = discounts.reduce((best, cur) =>
    cur.percentValue > best.percentValue ? cur : best
  );
  const prefix = uniquePercents.length === 1 ? "Save" : "Save up to";
  const monthsNote =
    uniquePercents.length === 1 && maxDiscount.monthsFree
      ? ` (${maxDiscount.monthsFree} ${maxDiscount.monthsFree === 1 ? "month" : "months"} free)`
      : "";

  return {
    fullCopy: `${prefix} ${maxDiscount.percentLabel} with yearly billing${monthsNote}`,
    badgeCopy: `${prefix} ${maxDiscount.percentLabel}`,
  };
}
