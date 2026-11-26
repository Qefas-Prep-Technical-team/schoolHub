"use client";

import React, { use, useMemo } from "react";
import { notFound } from "next/navigation";
import { useTheme } from "next-themes";
import { useSchoolLandingPageBySubdomain } from "@/lib/api/hooks/useSchool";
import SchoolNotFoundView from "@/components/common/SchoolNotFoundView";
import { isSubdomainHost } from "@/lib/utils/subdomain";
import { resolveTenantConfig, type TenantSchoolResponse } from "../components/tenantTypes";
import TenantHeader from "../components/TenantHeader";
import TenantContactSection from "../components/TenantContactSection";
import TenantFooter from "../components/TenantFooter";
import TenantCustomBlocks, { TenantLoadingSkeleton } from "../components/TenantCustomBlocks";

interface PageProps {
  params: Promise<{ tenant: string; slug: string[] }>;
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

export default function TenantCustomPage({ params }: PageProps) {
  const { tenant, slug } = use(params);
  const targetSlug = "/" + (slug || []).join("/");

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

  const activePage = config.customPages.find((p) => p.slug === targetSlug);

  if (!activePage || !activePage.blocks || activePage.blocks.length === 0) {
    return (
      <SchoolNotFoundView
        subdomain={tenant}
        customPath={targetSlug}
        type="page_not_found_on_school"
        schoolName={config.schoolName}
      />
    );
  }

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

      <TenantCustomBlocks
        blocks={activePage.blocks}
        primaryColor={config.primaryColor}
        fallbackHeroImage={config.heroImage}
      />

      <TenantContactSection tenant={tenant} config={config} darkMode={darkMode} />

      <TenantFooter config={config} darkMode={darkMode} />
    </div>
  );
}
