"use client";

import React from "react";
import Link from "next/link";
import type { ResolvedLegalLink, ResolvedTenantConfig } from "./tenantTypes";

interface TenantFooterProps {
  config: ResolvedTenantConfig;
  darkMode: boolean;
}

function FooterLegalLink({
  link,
  label,
  darkMode,
}: {
  link: ResolvedLegalLink;
  label: string;
  darkMode: boolean;
}) {
  const cls = `transition-colors duration-200 ${
    darkMode ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
  }`;

  if (link.isExternal) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={cls}>
      {label}
    </Link>
  );
}

export default function TenantFooter({ config, darkMode }: TenantFooterProps) {
  return (
    <footer
      className={`py-10 border-t transition-colors duration-300 ${
        darkMode
          ? "bg-slate-950 border-slate-900 text-slate-400"
          : "bg-white border-slate-200 text-slate-600"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
        <p className="text-sm text-center md:text-left whitespace-pre-wrap">
          {config.footerText}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium">
          <FooterLegalLink link={config.legalLinks.privacy} label="Privacy Policy" darkMode={darkMode} />
          <FooterLegalLink link={config.legalLinks.terms} label="Terms of Service" darkMode={darkMode} />
          <Link
            href="/data-deletion"
            className={`transition-colors duration-200 ${
              darkMode ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Data Deletion
          </Link>
        </div>
      </div>
    </footer>
  );
}

