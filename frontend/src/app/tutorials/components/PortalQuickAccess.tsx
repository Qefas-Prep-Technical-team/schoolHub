"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Building2, GraduationCap, Users } from "lucide-react";

const PORTALS = [
  {
    title: "School Administrators",
    description:
      "Configure terms, classes, staff permissions, broadsheets, and institutional billing.",
    href: "/login/school-admin",
    cta: "Open Admin Portal",
    icon: Building2,
    iconBg: "bg-indigo-600 text-white",
    accent: "text-indigo-600 dark:text-indigo-400",
    hoverBorder: "hover:border-indigo-300 dark:hover:border-indigo-700",
  },
  {
    title: "Teachers & Educators",
    description:
      "Build CBT exams, record continuous assessments, mark attendance, and share materials.",
    href: "/login/teacher",
    cta: "Open Teacher Portal",
    icon: BookOpen,
    iconBg: "bg-emerald-600 text-white",
    accent: "text-emerald-600 dark:text-emerald-400",
    hoverBorder: "hover:border-emerald-300 dark:hover:border-emerald-700",
  },
  {
    title: "Students & Learners",
    description:
      "Take timed CBT exams, submit assignments, view timetables, and review graded scripts.",
    href: "/login/student",
    cta: "Open Student Portal",
    icon: GraduationCap,
    iconBg: "bg-rose-600 text-white",
    accent: "text-rose-600 dark:text-rose-400",
    hoverBorder: "hover:border-rose-300 dark:hover:border-rose-700",
  },
  {
    title: "Parents & Guardians",
    description:
      "Monitor linked children, track daily attendance, pay school fees, and download reports.",
    href: "/login/parent",
    cta: "Open Parent Portal",
    icon: Users,
    iconBg: "bg-amber-500 text-white",
    accent: "text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-300 dark:hover:border-amber-700",
  },
] as const;

export default function PortalQuickAccess() {
  return (
    <section className="mt-20 pt-14 border-t border-slate-200/80 dark:border-slate-800/80">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-blue-600 dark:text-blue-400 mb-2">
          Ready to apply what you learned?
        </p>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
          Jump Straight Into Your Portal
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Choose your role below to sign in to your dedicated Qefas Hub workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PORTALS.map((portal) => {
          const Icon = portal.icon;
          return (
            <Link
              key={portal.title}
              href={portal.href}
              className={`group p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 ${portal.hoverBorder} shadow-xs hover:shadow-lg transition-all flex flex-col justify-between gap-5`}
            >
              <div className="space-y-3">
                <div
                  className={`size-11 rounded-xl ${portal.iconBg} flex items-center justify-center shadow-sm`}
                >
                  <Icon size={20} />
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {portal.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {portal.description}
                </p>
              </div>
              <span
                className={`text-xs font-bold ${portal.accent} inline-flex items-center gap-1.5`}
              >
                <span>{portal.cta}</span>
                <ArrowRight
                  size={14}
                  className="transform group-hover:translate-x-1 transition-transform"
                />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

