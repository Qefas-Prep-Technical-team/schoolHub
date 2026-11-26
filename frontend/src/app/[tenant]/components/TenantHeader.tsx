"use client";

import React from "react";
import Link from "next/link";
import { LogIn, Menu, Moon, Sun, X } from "lucide-react";
import type { ResolvedTenantConfig } from "./tenantTypes";

interface TenantHeaderProps {
  tenant: string;
  config: ResolvedTenantConfig;
  darkMode: boolean;
  onToggleTheme: () => void;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
}

export default function TenantHeader({
  tenant,
  config,
  darkMode,
  onToggleTheme,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
}: TenantHeaderProps) {
  const { schoolName, schoolLogo, schoolMotto, primaryColor, customPages, features, testimonials } = config;

  const defaultNavItems = [
    { href: "#home", label: "Overview" },
    { href: "#about", label: "About" },
    ...(features.length > 0 ? [{ href: "#features", label: "Highlights" }] : []),
    ...(testimonials.length > 0 ? [{ href: "#testimonials", label: "Reviews" }] : []),
    { href: "#contact", label: "Contact" },
  ];

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 border-b backdrop-blur-md ${
        darkMode
          ? "bg-slate-950/85 border-slate-900 text-slate-100"
          : "bg-white/90 border-slate-200 text-slate-900"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-4">
        <Link href={`/${tenant}`} className="flex items-center gap-3 min-w-0">
          {schoolLogo ? (
            <div
              className={`relative w-10 h-10 rounded-xl overflow-hidden shrink-0 border ${
                darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={schoolLogo} alt={schoolName} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              {schoolName.substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <span
              className={`block text-lg sm:text-xl font-bold truncate ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              {schoolName}
            </span>
            {schoolMotto && (
              <p
                className={`text-[11px] font-medium hidden sm:block truncate max-w-xs ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {schoolMotto}
              </p>
            )}
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            darkMode ? "text-slate-300" : "text-slate-600"
          }`}
        >
          {customPages.length > 0
            ? customPages.map((page) => (
                <Link
                  key={page.id}
                  href={page.slug === "/" ? `/${tenant}` : `/${tenant}${page.slug}`}
                  className={`transition-colors duration-200 ${
                    darkMode ? "hover:text-white" : "hover:text-slate-900"
                  }`}
                >
                  {page.title}
                </Link>
              ))
            : defaultNavItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className={`transition-colors duration-200 ${
                    darkMode ? "hover:text-white" : "hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </a>
              ))}
        </nav>

        {/* Desktop Controls */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-2.5 rounded-xl border transition-all duration-200 active:scale-95 ${
              darkMode
                ? "bg-slate-900 hover:bg-slate-800 border-slate-800 text-yellow-400"
                : "bg-white hover:bg-slate-100 border-slate-200 text-amber-500 shadow-sm"
            }`}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <Link
            href="/login"
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl text-white transition-all duration-200 shadow-sm hover:brightness-110"
            style={{ backgroundColor: primaryColor }}
          >
            <LogIn className="w-4 h-4" />
            Portal Login
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-2 rounded-xl border transition-all duration-200 ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-yellow-400"
                : "bg-white border-slate-200 text-amber-500 shadow-sm"
            }`}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
            className={`p-2 transition-colors duration-200 ${
              darkMode ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div
          className={`md:hidden absolute top-20 left-0 w-full py-6 px-6 flex flex-col gap-5 shadow-2xl border-b transition-all duration-300 ${
            darkMode ? "bg-slate-950 border-slate-900" : "bg-white border-slate-200"
          }`}
        >
          {customPages.length > 0
            ? customPages.map((page) => (
                <Link
                  key={page.id}
                  href={page.slug === "/" ? `/${tenant}` : `/${tenant}${page.slug}`}
                  onClick={onCloseMobileMenu}
                  className={`text-base font-medium ${
                    darkMode ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {page.title}
                </Link>
              ))
            : defaultNavItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMobileMenu}
                  className={`text-base font-medium ${
                    darkMode ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </a>
              ))}
          <Link
            href="/login"
            onClick={onCloseMobileMenu}
            className="flex items-center justify-center gap-2 w-full py-3 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg hover:brightness-110"
            style={{ backgroundColor: primaryColor }}
          >
            <LogIn className="w-4 h-4" />
            Portal Login
          </Link>
        </div>
      )}
    </header>
  );
}

