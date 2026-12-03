/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo } from "react";
import { useAuthStore } from "./login/services/auth-store";
import GenericLoader from "@/components/reuseables/GenericLoader";
import { useProtectedRoute } from "@/hooks/useProtectedRoute";
import { ShieldCheck, GraduationCap, Users, UserCog, Lock } from "lucide-react";
import { DashboardTransitionScreen } from "./components/DashboardTransitionScreen";
import { PingWrapper } from "@/utils/PingWrapper";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const {
    userType,
    isInitialized,
    isAuthenticated,
    hasCompletedOnboarding,
    isTransitioning,
    transitionRole,
    transitionUserName,
    transitionExamDay,
  } = useAuthStore();

  const safeType = (userType ?? "").toLowerCase();

  const redirectTo = useMemo(() => {
    // If user isn't logged in, no redirect
    if (!isAuthenticated) return "";

    // If user is explicitly revisiting onboarding, skip redirect
    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      if (search.get("revisit") === "true" && window.location.pathname === "/onboarding") {
        return "";
      }
    }

    // If already on /onboarding, /select-plan, /checkout, or /login/callback, do not redirect
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      if (
        p === "/onboarding" || 
        p.startsWith("/select-plan") || 
        p.startsWith("/checkout") ||
        p.startsWith("/login/callback")
      ) {
        return "";
      }
    }

    // If logged in but onboarding not done, push to onboarding
    if (!hasCompletedOnboarding) {
      return `/onboarding?type=${userType ?? ""}`;
    }

    // Otherwise go to role dashboard
    return `/dashboard/${safeType}`;
  }, [isAuthenticated, hasCompletedOnboarding, userType, safeType]);

  // Redirect to dashboard/onboarding if they are already logged in
  const { isChecking } = useProtectedRoute({
    requireAuth: false,
    redirectTo,
  });

  const getLoaderConfig = () => {
    switch (userType) {
      case "STUDENT":
        return { msg: "Entering Student Portal", color: "pink" as const, icon: GraduationCap };
      case "TEACHER":
        return { msg: "Accessing Faculty Suite", color: "emerald" as const, icon: Users };
      case "ADMIN":
        return { msg: "Secure Admin Access", color: "blue" as const, icon: UserCog };
      case "PARENT":
        return { msg: "Opening Parent Dashboard", color: "amber" as const, icon: ShieldCheck };
      default:
        return { msg: "Confirming Status", color: "blue" as const, icon: Lock };
    }
  };

  if (isChecking || !isInitialized) {
    const config = getLoaderConfig();
    return <GenericLoader message={config.msg} color={config.color} Icon={config.icon} />;
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 animate-in fade-in duration-500">
      <PingWrapper>
        {isTransitioning && transitionRole ? (
          <DashboardTransitionScreen
            role={transitionRole}
            userName={transitionUserName || undefined}
            examDay={transitionExamDay}
          />
        ) : null}
        {children}
      </PingWrapper>
    </main>
  );
}
