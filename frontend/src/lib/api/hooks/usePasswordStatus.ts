import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";

interface AuthMeSecurityData {
  hasPassword?: boolean;
  authProvider?: string;
}

export const PASSWORD_STATUS_QUERY_KEY = ["auth-password-status"] as const;

export function usePasswordStatus() {
  const { user, updateUser } = useAuthStore();

  const query = useQuery<AuthMeSecurityData>({
    queryKey: [...PASSWORD_STATUS_QUERY_KEY, user?.id],
    queryFn: async () => {
      const response = await apiClient.get<{
        success: boolean;
        data?: AuthMeSecurityData;
      }>("/auth/me");
      return response.data?.data ?? {};
    },
    enabled: Boolean(user?.id),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  useEffect(() => {
    if (!query.data || typeof query.data.hasPassword !== "boolean") return;
    if (
      user?.hasPassword !== query.data.hasPassword ||
      (query.data.authProvider && user?.authProvider !== query.data.authProvider)
    ) {
      updateUser({
        hasPassword: query.data.hasPassword,
        ...(query.data.authProvider ? { authProvider: query.data.authProvider } : {}),
      });
    }
  }, [query.data, user?.hasPassword, user?.authProvider, updateUser]);

  const hasPassword =
    typeof query.data?.hasPassword === "boolean"
      ? query.data.hasPassword
      : typeof user?.hasPassword === "boolean"
        ? user.hasPassword
        : true;

  const authProvider = query.data?.authProvider || user?.authProvider || "EMAIL";

  return {
    hasPassword,
    authProvider,
    isLoading: query.isLoading && typeof user?.hasPassword !== "boolean",
  };
}
