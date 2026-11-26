"use client";

import React, { use, useMemo } from "react";
import { notFound } from "next/navigation";
import { useTheme } from "next-themes";
import { useSchoolLandingPageBySubdomain } from "@/lib/api/hooks/useSchool";
import SchoolNotFoundView from "@/components/common/SchoolNotFoundView";
import { isSubdomainHost } from "@/lib/utils/subdomain";
import { resolveTenantConfig, type TenantSchoolResponse } from "./components/tenantTypes";
import TenantHeader from "./components/TenantHeader";
import TenantHeroAndProfile from "./components/TenantHeroAndProfile";
import TenantContactSection from "./components/TenantContactSection";
import TenantFooter from "./components/TenantFooter";
import TenantCustomBlocks, { TenantLoadingSkeleton } from "./components/TenantCustomBlocks";

interface PageProps {
  params: Promise<{ tenant: string }>;
}

const SYSTEM_PATHS = new Set([
  "dashboard",
  "login",
  "signup",
  "verification",
  "onboarding",
  "checkout",
  "unauthorized",
  "pricing",
  "features",
  "join",
  "auth",
  "home",
  "index",
  "api",
  "console",
  "admin",
  "about",
  "contact",
  "terms",
  "privacy",
  "data-deletion",
  "payment",
]);

export default function TenantLandingPage({ params }: PageProps) {
  const { tenant } = use(params);

  const isInvalidSystemPath = !isSubdomainHost() && SYSTEM_PATHS.has(tenant.toLowerCase());
  const { data: schoolData, isLoading, error } = useSchoolLandingPageBySubdomain(
    isInvalidSystemPath ? "" : tenant,
  );

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = React.useState(false);
  React.useEffect(() => {
    setThemeMounted(true);
  }, []);

  const darkMode = themeMounted ? resolvedTheme === "dark" : true;
  const toggleTheme = () => setTheme(darkMode ? "light" : "dark");

  const config = useMemo(
    () => (schoolData ? resolveTenantConfig(schoolData as TenantSchoolResponse) : null),
    [schoolData],
  );

  if (isInvalidSystemPath) {
    notFound();
    return null;
  }

  if (isLoading) {
    return <TenantLoadingSkeleton />;
  }

  if (error || !config) {
    if (isSubdomainHost()) {
      return <SchoolNotFoundView subdomain={tenant} type="school_not_found" />;
    }
    notFound();
    return null;
  }

  const homeCustomPage = config.customPages.find((p) => p.slug === "/");
  const hasCustomHomeBlocks = Boolean(homeCustomPage?.blocks && homeCustomPage.blocks.length > 0);

  return (
    <div
      className={`min-h-screen transition-colors duration-300 selection:bg-blue-500 selection:text-white font-sans overflow-x-hidden ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      <TenantHeader
        tenant={tenant}
        config={config}
        darkMode={darkMode}
        onToggleTheme={toggleTheme}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
      />

      {hasCustomHomeBlocks && homeCustomPage?.blocks ? (
        <TenantCustomBlocks
          blocks={homeCustomPage.blocks}
          primaryColor={config.primaryColor}
          fallbackHeroImage={config.heroImage}
        />
      ) : (
        <TenantHeroAndProfile config={config} darkMode={darkMode} />
      )}

      <TenantContactSection tenant={tenant} config={config} darkMode={darkMode} />

      <TenantFooter config={config} darkMode={darkMode} />
    </div>
  );
}
