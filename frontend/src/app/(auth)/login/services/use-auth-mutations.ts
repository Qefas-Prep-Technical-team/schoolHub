"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Cookies from "js-cookie";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAuthStore, UserType } from "./auth-store";
import { useAuthToast, useErrorToast, useToast } from "@/lib/hooks/useToast";
import { authAPI } from "./auth-api";
import { requestDeviceLocationPermission } from "@/lib/utils/deviceDetector";

/**
 * Clears stale auth keys from localStorage on login while preserving critical
 * device fingerprint (`flexiti_device_id`), in-progress exam answers/position
 * (`qefas_exam_*`), question paper drafts (`qefas_paper_draft_*`), and device
 * location state so students resuming an exam after session expiry continue
 * seamlessly from where they stopped.
 */
function clearStaleAuthStorage() {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const shouldPreserve =
        key === "flexiti_device_id" ||
        key.startsWith("qefas_exam_") ||
        key.startsWith("qefas_paper_draft_") ||
        key === "qefas_device_location" ||
        key === "qefas_location_granted" ||
        key === "qefas-theme" ||
        key === "qefas-sidebar-collapsed" ||
        key === "theme";
      if (!shouldPreserve) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export const useLoginMutation = () => {
  const queryClient = useQueryClient();
  const authToast = useAuthToast();
  const errorToast = useErrorToast();
  const { info } = useToast();
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const setPending2FA = useAuthStore((state) => state.setPending2FA);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const setTransitioning = useAuthStore((state) => state.setTransitioning);

  return useMutation({
    mutationFn: async (credentials: {
      email: string;
      password?: string;
      userType: UserType;
      isNewUser?: boolean;
      preAuthToken?: string;
    }) => {
      // Prompt user for location permission prior to sign-in
      try {
        await requestDeviceLocationPermission();
      } catch (locErr) {
        console.warn("Location permission check deferred:", locErr);
      }

      const { isNewUser, ...rest } = credentials;
      return authAPI.login(rest);
    },
    onSuccess: (response: any, variables) => {
      try {
        console.log("DEBUG: Login onSuccess received response:", response);

        // Clear previous session data from storage and cache while preserving exam progress & deviceId
        clearStaleAuthStorage();
        queryClient.clear();

        if (response.require2FA || (response.data && response.data.require2FA)) {
          // Trigger 2FA flow without setting isAuthenticated to true
          const tempToken = response.tempToken || (response.data && response.data.tempToken);
          const allowSchoolDeviceVerification = Boolean(
            response.allowSchoolDeviceVerification ??
              response.data?.allowSchoolDeviceVerification
          );
          const schoolName =
            response.schoolName || response.data?.schoolName || undefined;
          setPending2FA({
            ...variables,
            require2FA: true,
            tempToken,
            allowSchoolDeviceVerification,
            schoolName,
          } as any);
          return;
        }

        if (!response || !response.data) {
          throw new Error("Invalid response format: 'data' property is missing.");
        }

        const userWithType = {
          ...response.data.user,
          name: response.data.user?.name || response.data.user?.fullName || "User",
          userType: variables.userType,
          schools: response.data.schools || response.data.user?.schools || [],
        };

        setAuth(userWithType, response.data.accessToken);
        if (typeof window !== "undefined" && response.data.refreshToken) {
          localStorage.setItem("qefas_refresh_token", response.data.refreshToken);
        }

        const isNewUser = variables.isNewUser ?? (typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get("new") === "true"
          : false);

        authToast.loginSuccess(userWithType.name);

        const actualRole = response.data.userRole || variables.userType;
        const userDash = actualRole.toLowerCase().replace('_', '-');

        const isAdminWithoutPlan = actualRole === 'ADMIN' && !response.data.user.plan;

        const redirectUrl = typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get("redirect") || sessionStorage.getItem("pendingJoinRedirect")
          : null;

        if (redirectUrl) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem("pendingJoinRedirect");
          }
          router.replace(redirectUrl);
          return;
        }

        if (isAdminWithoutPlan) {
          setHasCompletedOnboarding(false);
          router.replace('/select-plan');
          return;
        }

        setHasCompletedOnboarding(true);
        setTransitioning(
          true,
          actualRole,
          userWithType.name,
          response.data.examDay ?? null
        );

        setTimeout(() => {
          setTransitioning(false);
          router.replace(`/dashboard/${userDash}`);
        }, 2500);
      } catch (err: any) {
        console.error("CRITICAL: Error in login onSuccess handler:", err);
        errorToast.show(err.message || "Failed to set up login session");
      }
    },
    onError: (error: any, variables) => {
      const errorMessage = error.response?.data?.message || "Login failed";

      if (
        error.response?.status === 403 &&
        (errorMessage.toLowerCase().includes("verified") ||
          errorMessage.toLowerCase().includes("verification"))
      ) {
        info("Redirection to verification page for account verification.");

        const preAuthToken = error.response?.data?.preAuthToken;
        const allowSchoolVerify = Boolean(error.response?.data?.allowSchoolDeviceVerification);
        const schoolName = error.response?.data?.schoolName || "";
        const isDeviceCheck = Boolean(preAuthToken);
        if (preAuthToken) {
          sessionStorage.setItem("preAuthToken", preAuthToken);
        }
        if (allowSchoolVerify) {
          sessionStorage.setItem("allowSchoolDeviceVerification", "true");
          if (schoolName) {
            sessionStorage.setItem("schoolDeviceVerificationName", schoolName);
          }
        } else {
          sessionStorage.removeItem("allowSchoolDeviceVerification");
          sessionStorage.removeItem("schoolDeviceVerificationName");
        }

        const reasonQuery = isDeviceCheck ? "&reason=device" : "&reason=email";
        const schoolQuery = allowSchoolVerify
          ? `&schoolVerify=true${schoolName ? `&schoolName=${encodeURIComponent(schoolName)}` : ""}`
          : "";
        router.push(
          `/verification?email=${encodeURIComponent(variables.email)}&userType=${variables.userType}&requestCode=true${reasonQuery}${schoolQuery}`,
        );
        return;
      }

      if (
        error.response?.data?.code === "WRONG_PORTAL" ||
        errorMessage.toLowerCase().includes("please login through the correct portal")
      ) {
        const detectedRole = error.response?.data?.detectedRole || "";
        const correctPortal = error.response?.data?.correctPortal || "";
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          url.searchParams.set("error", errorMessage);
          url.searchParams.set("wrong_portal", "true");
          if (detectedRole) url.searchParams.set("detected_role", detectedRole);
          if (correctPortal) url.searchParams.set("correct_portal", correctPortal);
          window.history.replaceState({}, "", url.pathname + url.search);

          window.dispatchEvent(
            new CustomEvent("wrong_portal_event", {
              detail: {
                error: errorMessage,
                wrong_portal: true,
                detected_role: detectedRole,
                correct_portal: correctPortal,
              },
            })
          );
        }
      }

      errorToast.show(errorMessage);
      console.error("Login failed:", error);
      throw error;
    },
  });
};

export const useActualLogoutMutation = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const setLogoutModalOpen = useAuthStore((state) => state.setLogoutModalOpen);
  const authToast = useAuthToast();

  const finalizeClientLogout = () => {
    setLogoutModalOpen(false);
    queryClient.clear(); // Clear all cached data (admin, parent, etc)
    clearAuth();
    authToast.logoutSuccess();
    router.replace("/login");
    setTimeout(() => {
      useAuthStore.getState().setLoggingOut(false);
    }, 600);
  };

  return useMutation({
    mutationFn: authAPI.logout,
    onSuccess: () => {
      finalizeClientLogout();
    },
    onError: () => {
      finalizeClientLogout();
    },
  });
};

export const useLogoutMutation = () => {
  const setLogoutModalOpen = useAuthStore((state) => state.setLogoutModalOpen);

  return {
    mutate: () => setLogoutModalOpen(true),
    mutateAsync: async () => setLogoutModalOpen(true),
    isPending: false,
  };
};

export const useLogin2FAMutation = () => {
  const queryClient = useQueryClient();
  const authToast = useAuthToast();
  const errorToast = useErrorToast();
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const setTransitioning = useAuthStore((state) => state.setTransitioning);
  const userTemp = useAuthStore((state) => state.user);

  return useMutation({
    mutationFn: (data: { tempToken: string; code: string }) => authAPI.login2FA(data),
    onSuccess: (response: any) => {
      try {
        clearStaleAuthStorage();
        queryClient.clear();
        Cookies.remove("token", { path: "/" });
        Cookies.remove("refreshToken", { path: "/" });

        if (!response || !response.data) throw new Error("Invalid response format");

        const actualRole = response.data.user?.role || response.data.userRole || userTemp?.userType;
        const userWithType = {
          ...response.data.user,
          name: response.data.user?.name || response.data.user?.fullName || "User",
          userType: actualRole,
        };

        if (!response.data.accessToken) {
          throw new Error("CRITICAL: accessToken is missing from the server response!");
        }

        setAuth(userWithType, response.data.accessToken);
        if (typeof window !== "undefined" && response.data.refreshToken) {
          localStorage.setItem("qefas_refresh_token", response.data.refreshToken);
        }
        setHasCompletedOnboarding(true);

        authToast.loginSuccess(userWithType.name);

        const redirectUrl =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("redirect") ||
            sessionStorage.getItem("pendingJoinRedirect")
            : null;

        if (redirectUrl) {
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("pendingJoinRedirect");
          }
          router.replace(redirectUrl);
          return;
        }

        const userDash = String(actualRole).toLowerCase().replace('_', '-');
        setTransitioning(true, String(actualRole), userWithType.name);

        setTimeout(() => {
          setTransitioning(false);
          router.replace(`/dashboard/${userDash}`);
        }, 2500);

      } catch (err: any) {
        errorToast.show(err.message || "2FA Login failed");
      }
    },
    onError: (error: any) => {
      errorToast.show(error.response?.data?.message || "Invalid 2FA code");
    }
  });
};

export const useSend2FAEmailMutation = () => {
  const { success } = useToast();
  const errorToast = useErrorToast();

  return useMutation({
    mutationFn: (data: { tempToken: string }) => authAPI.send2FAEmail(data),
    onSuccess: () => {
      success.show("Verification email sent. Please check your inbox for the 6-digit code.");
    },
    onError: (error: any) => {
      errorToast.show(error.response?.data?.message || "Failed to send email");
    }
  });
};
