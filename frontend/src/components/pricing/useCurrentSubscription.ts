import { useAuthStore } from "@/app/(auth)/login/services/auth-store";
import { useSchoolBilling, useUserBilling } from "@/lib/api/hooks/useSchool";
import type { Subscription } from "@/lib/planStatus";

/**
 * The signed-in user's live subscription (the school's, for admins). Falls back to the plan saved
 * at login when billing cannot be read, e.g. for admins without billing access.
 */
export function useCurrentSubscription(enabled: boolean): { subscription?: Subscription; isLoading: boolean } {
  const { user, userType, isAuthenticated } = useAuthStore();
  const isActive = enabled && isAuthenticated && !!user;
  const isAdmin = userType === "ADMIN";
  const schoolId = user?.schools?.[0]?.schoolId || user?.tenantId || "";

  const school = useSchoolBilling(isActive && isAdmin ? schoolId : "", { limit: 1 });
  const personal = useUserBilling(isActive && !isAdmin ? (user?.id ?? "") : "", { limit: 1 });
  if (!isActive) return { isLoading: false };

  const live: Subscription | undefined = isAdmin ? school.data?.subscription : personal.data?.data?.subscription;
  return {
    subscription: live ?? { plan: user?.plan, billingCycle: user?.billingCycle },
    isLoading: isAdmin ? school.isLoading : personal.isLoading,
  };
}
