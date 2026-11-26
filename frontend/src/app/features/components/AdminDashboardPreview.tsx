"use client";

import React, { FC } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  BarChart3,
  Wallet,
  CalendarCheck,
  Bell,
  Search,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Building2,
  FileText,
  Megaphone,
  Award,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Students", icon: Users, active: false },
  { label: "Teachers", icon: GraduationCap, active: false },
  { label: "Classes", icon: BookOpen, active: false },
  { label: "Exams & CA", icon: ClipboardCheck, active: false },
  { label: "Grades", icon: BarChart3, active: false },
  { label: "Attendance", icon: CalendarCheck, active: false },
  { label: "Finance", icon: Wallet, active: false },
] as const;

const KPI_CARDS = [
  {
    label: "Total Students",
    value: "1,248",
    delta: "+12%",
    deltaStyle: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/15",
    icon: Users,
    iconStyle: "bg-blue-600 text-white",
  },
  {
    label: "Teachers",
    value: "89",
    delta: "97% in",
    deltaStyle: "text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-500/15",
    icon: GraduationCap,
    iconStyle: "bg-indigo-600 text-white",
  },
  {
    label: "Active Classes",
    value: "42",
    delta: "JSS1–SS3",
    deltaStyle: "text-purple-700 bg-purple-50 dark:text-purple-300 dark:bg-purple-500/15",
    icon: BookOpen,
    iconStyle: "bg-purple-600 text-white",
  },
  {
    label: "Avg. Mastery",
    value: "84.6%",
    delta: "Grade A",
    deltaStyle: "text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/15",
    icon: Award,
    iconStyle: "bg-amber-500 text-white",
  },
] as const;

const WEEKLY_ATTENDANCE = [
  { day: "Mon", students: 94, staff: 98 },
  { day: "Tue", students: 97, staff: 96 },
  { day: "Wed", students: 92, staff: 95 },
  { day: "Thu", students: 98, staff: 99 },
  { day: "Fri", students: 95, staff: 97 },
] as const;

const LIVE_UPDATES = [
  {
    title: "SS3 Physics CBT Exam",
    meta: "142/148 scripts auto-graded",
    badge: "96%",
    badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  {
    title: "JSS2 Mathematics CA2",
    meta: "Scores synced to report sheets",
    badge: "Synced",
    badgeClass: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  },
  {
    title: "2nd Term Fee Collection",
    meta: "₦14.8M settled via Paystack",
    badge: "+18%",
    badgeClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  },
] as const;

const AdminDashboardPreview: FC = () => {
  return (
    <div
      className="w-full rounded-[1.5rem] overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 text-left shadow-inner select-none"
      aria-label="Visual representation of the Qefas Hub Admin Dashboard"
    >
      {/* Crisp Browser Window Chrome */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
        </div>
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          app.qefashub.com/dashboard/admin
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-0.5 rounded-full border border-indigo-200/70 dark:border-indigo-500/30">
          Admin Portal
        </div>
      </div>

      {/* App Shell: Sidebar + Main Canvas */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left Sidebar */}
        <aside className="hidden md:flex md:col-span-3 flex-col bg-white dark:bg-slate-900/95 border-r border-slate-200 dark:border-slate-800 p-3.5">
          <div className="flex items-center gap-2.5 px-1.5 pb-4 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-xs shadow-sm shadow-blue-600/30 shrink-0">
              QH
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-black text-slate-900 dark:text-white tracking-tight truncate uppercase">
                Graceland High
              </p>
              <p className="text-[9px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Admin Suite
              </p>
            </div>
          </div>

          <nav className="space-y-1 flex-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[11px] font-bold transition-colors ${
                    item.active
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
              );
            })}
          </nav>

          {/* Compact System Health Pill */}
          <div className="mt-4 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 dark:text-slate-200 mb-1">
              <span>Term Progress</span>
              <span className="text-blue-600 dark:text-blue-400">Week 9/12</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div className="w-3/4 h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500" />
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="md:col-span-9 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-1 max-w-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[10px] font-medium truncate">
                Search students, classes, exams...
              </span>
              <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hidden sm:inline">
                ⌘K
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300">
                <Bell className="w-3.5 h-3.5" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
              </div>
              <div className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center">
                  PA
                </div>
                <span className="text-[10px] font-bold text-slate-800 dark:text-slate-100 hidden sm:inline">
                  Principal Adeyemi
                </span>
              </div>
            </div>
          </div>

          {/* Dashboard Content Body */}
          <div className="p-4 space-y-3.5">
            {/* Hero Banner + Today at a Glance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Executive Hero Banner */}
              <div className="lg:col-span-8 relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 border border-indigo-800/60 p-4 text-white shadow-md">
                <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-indigo-500/25 blur-2xl pointer-events-none" />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[9px] font-bold text-white">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Second Term • 2026/2027
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/30 text-[9px] font-bold text-indigo-100">
                    <Award className="w-3 h-3 text-amber-300" />
                    Standing: A (84.6%)
                  </span>
                </div>

                <div className="relative z-10 mb-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1 mb-0.5">
                    <Building2 className="w-3 h-3" />
                    Graceland High School
                  </p>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                    Welcome back
                  </h3>
                </div>

                <div className="relative z-10 p-2.5 rounded-xl bg-white/10 border border-white/15 flex items-start gap-2 mb-3">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                  </div>
                  <p className="text-[10px] text-slate-100 leading-snug font-medium">
                    <span className="font-bold text-white">AI Academic Briefing:</span>{" "}
                    SS3 STEM mastery improved by +6.4% this week. 98% of CA2 scores are verified.
                  </p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-slate-900 text-[10px] font-bold shadow-sm">
                    <FileText className="w-3 h-3 text-indigo-600" />
                    Weekly Report
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-white text-[10px] font-bold">
                    <Megaphone className="w-3 h-3 text-emerald-400" />
                    Announce
                  </span>
                </div>
              </div>

              {/* Today at a Glance */}
              <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                    Today at a Glance
                  </p>
                  <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                    Live
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between text-[10px] mb-1">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Student Attendance
                      </span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        96.4%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className="w-[96%] h-full rounded-full bg-emerald-500" />
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between text-[10px] mb-1">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Staff Checked In
                      </span>
                      <span className="font-black text-blue-600 dark:text-blue-400">
                        86 / 89
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className="w-[97%] h-full rounded-full bg-blue-600" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-[10px]">
                    <span className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                      CBT Exams Active
                    </span>
                    <span className="font-black text-indigo-700 dark:text-indigo-300">
                      3 Live
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 KPI Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {KPI_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`w-7 h-7 rounded-lg ${card.iconStyle} flex items-center justify-center shadow-xs`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span
                        className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${card.deltaStyle}`}
                      >
                        {card.delta}
                      </span>
                    </div>
                    <p className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-none">
                      {card.value}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                      {card.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Bottom Analytics & Live Operations Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Attendance & Performance Chart */}
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-[11px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Weekly Attendance &amp; CA Trend
                    </p>
                    <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
                      Real-time daily check-ins across all 42 classes
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 text-[9px] font-bold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-blue-600" />
                      Students
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-indigo-400" />
                      Staff
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-3 items-end h-28 pt-2 px-1 border-t border-slate-100 dark:border-slate-800">
                  {WEEKLY_ATTENDANCE.map((item) => (
                    <div
                      key={item.day}
                      className="flex flex-col items-center justify-end h-full gap-1.5"
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-20">
                        <div
                          className="w-3.5 sm:w-4 rounded-t-md bg-gradient-to-t from-blue-600 to-blue-400 shadow-xs"
                          style={{ height: `${item.students}%` }}
                          title={`Students: ${item.students}%`}
                        />
                        <div
                          className="w-3.5 sm:w-4 rounded-t-md bg-gradient-to-t from-indigo-500 to-indigo-300 shadow-xs"
                          style={{ height: `${item.staff}%` }}
                          title={`Staff: ${item.staff}%`}
                        />
                      </div>
                      <span className="text-[9px] font-bold text-slate-600 dark:text-slate-400">
                        {item.day}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Institutional Activity */}
              <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                    Live Academic Feed
                  </p>
                  <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400">
                    Updated now
                  </span>
                </div>

                <div className="space-y-2">
                  {LIVE_UPDATES.map((update) => (
                    <div
                      key={update.title}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-slate-900 dark:text-white truncate">
                          {update.title}
                        </p>
                        <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400 truncate">
                          {update.meta}
                        </p>
                      </div>
                      <span
                        className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${update.badgeClass}`}
                      >
                        {update.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardPreview;

