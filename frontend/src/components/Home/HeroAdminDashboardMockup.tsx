"use client";

import React, { FC } from "react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Students", icon: Users, active: false },
  { label: "Teachers", icon: GraduationCap, active: false },
  { label: "Classes", icon: BookOpen, active: false },
  { label: "Exams & CA", icon: ClipboardCheck, active: false },
  { label: "Grades", icon: BarChart3, active: false },
  { label: "Attendance", icon: CalendarCheck, active: false },
  { label: "Finance", icon: Wallet, active: false },
] as const;

const KPI_STATS = [
  {
    label: "Students",
    value: "1,248",
    badge: "+12%",
    badgeClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: Users,
    iconClass: "bg-blue-600 text-white",
  },
  {
    label: "Teachers",
    value: "89",
    badge: "97% in",
    badgeClass: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    icon: GraduationCap,
    iconClass: "bg-indigo-600 text-white",
  },
  {
    label: "Classes",
    value: "42",
    badge: "JSS1–SS3",
    badgeClass: "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
    icon: BookOpen,
    iconClass: "bg-purple-600 text-white",
  },
  {
    label: "Mastery",
    value: "84.6%",
    badge: "Grade A",
    badgeClass: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    icon: Award,
    iconClass: "bg-amber-500 text-white",
  },
] as const;

const ATTENDANCE_BARS = [
  { day: "Mon", students: 94, staff: 98 },
  { day: "Tue", students: 97, staff: 96 },
  { day: "Wed", students: 91, staff: 95 },
  { day: "Thu", students: 98, staff: 99 },
  { day: "Fri", students: 95, staff: 97 },
] as const;

const ACTIVITY_ROWS = [
  {
    title: "SS3 Physics CBT",
    detail: "142/148 auto-graded",
    pill: "96%",
    pillClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  {
    title: "JSS2 Maths CA2",
    detail: "Broadsheet synced",
    pill: "Verified",
    pillClass: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  },
  {
    title: "2nd Term Fees",
    detail: "₦14.8M collected",
    pill: "+18%",
    pillClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  },
] as const;

const HeroAdminDashboardMockup: FC = () => {
  return (
    <div
      className="relative w-full max-w-[640px] mx-auto lg:max-w-none select-none"
      aria-label="Qefas Hub Admin Dashboard live visual preview"
    >
      {/* Ambient glow behind frame */}
      <div className="absolute -inset-4 bg-gradient-to-tr from-blue-600/30 via-indigo-500/20 to-sky-400/25 rounded-[2.5rem] blur-3xl -z-10 pointer-events-none" />

      {/* Crisp Dark Bezel Frame */}
      <div className="relative rounded-[1.75rem] p-2 bg-slate-900/95 border border-white/15 shadow-[0_28px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl">
        <div className="rounded-[1.3rem] overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-left">
          {/* Window Bar */}
          <div className="flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[9px] font-semibold text-slate-600 dark:text-slate-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              qefashub.com/dashboard/admin
            </div>
            <span className="text-[9px] font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              Admin
            </span>
          </div>

          {/* App Shell */}
          <div className="grid grid-cols-1 sm:grid-cols-12">
            {/* Compact Admin Sidebar */}
            <aside className="hidden sm:flex sm:col-span-3 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-2.5">
              <div className="flex items-center gap-2 pb-2.5 mb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-[9px] flex items-center justify-center shrink-0 shadow-xs">
                  QH
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-black text-slate-900 dark:text-white uppercase truncate">
                    Graceland
                  </p>
                  <p className="text-[7px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    Admin Portal
                  </p>
                </div>
              </div>

              <div className="space-y-0.5 flex-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[9px] font-bold ${item.active
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-400"
                        }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex items-center justify-between text-[8px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  <span>Term 2</span>
                  <span className="text-blue-600 dark:text-blue-400">Wk 9/12</span>
                </div>
                <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div className="w-3/4 h-full rounded-full bg-blue-600" />
                </div>
              </div>
            </aside>

            {/* Main Dashboard Area */}
            <div className="sm:col-span-9 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950">
              {/* TopNavBar */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1 max-w-[190px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-400">
                  <Search className="w-2.5 h-2.5 shrink-0" />
                  <span className="text-[8px] font-medium truncate">Search students, exams...</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="relative w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                    <Bell className="w-3 h-3" />
                    <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
                  </div>
                  <div className="flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                    <div className="w-4.5 h-4.5 rounded-md bg-indigo-600 text-white text-[8px] font-black flex items-center justify-center">
                      PA
                    </div>
                    <span className="text-[8px] font-bold text-slate-800 dark:text-slate-200 hidden xs:inline">
                      Adeyemi
                    </span>
                  </div>
                </div>
              </div>

              {/* Body Content */}
              <div className="p-3 space-y-2.5">
                {/* Greeting + Setup Pill */}
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[7px] font-bold uppercase tracking-widest text-slate-400">
                      THURSDAY • SECOND TERM 2026/2027
                    </p>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                      Good morning, Principal Adeyemi 👋
                    </p>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 text-[8px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
                    Live Sync
                  </span>
                </div>

                {/* AdminHeroBanner + Today at a Glance */}
                <div className="grid grid-cols-12 gap-2">
                  {/* Hero Banner */}
                  <div className="col-span-7 relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 border border-indigo-800/60 p-2.5 text-white">
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/10 text-[7px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        2nd Term • 2026/27
                      </span>
                      <span className="text-[7px] font-bold text-amber-300">
                        Grade A (84.6%)
                      </span>
                    </div>

                    <p className="text-[7px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1">
                      <Building2 className="w-2.5 h-2.5" />
                      Graceland High
                    </p>
                    <p className="text-xs font-black text-white leading-tight mb-1.5">
                      Welcome back
                    </p>

                    <div className="p-1.5 rounded-lg bg-white/10 border border-white/10 flex items-start gap-1.5 mb-2">
                      <Sparkles className="w-2.5 h-2.5 text-amber-300 shrink-0 mt-0.5" />
                      <p className="text-[7.5px] text-slate-200 leading-snug">
                        SS3 STEM average up <strong className="text-white">+6.4%</strong> this week. 98% CA2 verified.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-slate-900 text-[7.5px] font-bold">
                        <FileText className="w-2.5 h-2.5 text-indigo-600" />
                        Report
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white text-[7.5px] font-bold">
                        <Megaphone className="w-2.5 h-2.5 text-emerald-400" />
                        Announce
                      </span>
                    </div>
                  </div>

                  {/* Today at a Glance */}
                  <div className="col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[8.5px] font-extrabold text-slate-900 dark:text-white">
                        Today&apos;s Glance
                      </span>
                      <span className="text-[7px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded-full">
                        Live
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div>
                        <div className="flex justify-between text-[7.5px] mb-0.5">
                          <span className="text-slate-500 dark:text-slate-400 font-semibold">Attendance</span>
                          <span className="font-black text-emerald-600 dark:text-emerald-400">96.4%</span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="w-[96%] h-full rounded-full bg-emerald-500" />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[7.5px] mb-0.5">
                          <span className="text-slate-500 dark:text-slate-400 font-semibold">Staff In</span>
                          <span className="font-black text-blue-600 dark:text-blue-400">86 / 89</span>
                        </div>
                        <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="w-[97%] h-full rounded-full bg-blue-600" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between px-1.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-[7.5px]">
                        <span className="font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 text-indigo-600 dark:text-indigo-400" />
                          CBT Exams
                        </span>
                        <span className="font-black text-indigo-700 dark:text-indigo-300">3 Live</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-4 gap-1.5">
                  {KPI_STATS.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 shadow-2xs"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className={`w-5 h-5 rounded-md ${stat.iconClass} flex items-center justify-center`}>
                            <Icon className="w-2.5 h-2.5" />
                          </div>
                          <span className={`text-[7px] font-extrabold px-1 py-0.5 rounded-full ${stat.badgeClass}`}>
                            {stat.badge}
                          </span>
                        </div>
                        <p className="text-xs font-black text-slate-900 dark:text-white leading-none">
                          {stat.value}
                        </p>
                        <p className="text-[7.5px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {stat.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Row: Weekly Attendance Chart + Live Academic Feed */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[8.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1">
                        <TrendingUp className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
                        Attendance Trend
                      </span>
                      <span className="text-[7px] font-bold text-slate-400">Mon–Fri</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 items-end h-16 pt-1">
                      {ATTENDANCE_BARS.map((bar) => (
                        <div key={bar.day} className="flex flex-col items-center justify-end h-full gap-1">
                          <div className="w-full flex items-end justify-center gap-0.5 h-12">
                            <div
                              className="w-2 rounded-t-sm bg-gradient-to-t from-blue-600 to-blue-400"
                              style={{ height: `${bar.students}%` }}
                            />
                            <div
                              className="w-2 rounded-t-sm bg-gradient-to-t from-indigo-500 to-indigo-300"
                              style={{ height: `${bar.staff}%` }}
                            />
                          </div>
                          <span className="text-[7px] font-bold text-slate-500 dark:text-slate-400">
                            {bar.day}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[8.5px] font-extrabold text-slate-900 dark:text-white">
                        Live Activity
                      </span>
                      <span className="text-[7px] font-bold text-blue-600 dark:text-blue-400">
                        Now
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {ACTIVITY_ROWS.map((row) => (
                        <div
                          key={row.title}
                          className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/80"
                        >
                          <div className="min-w-0">
                            <p className="text-[8px] font-bold text-slate-900 dark:text-white truncate">
                              {row.title}
                            </p>
                            <p className="text-[7px] text-slate-500 dark:text-slate-400 truncate">
                              {row.detail}
                            </p>
                          </div>
                          <span className={`text-[7px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0 ${row.pillClass}`}>
                            {row.pill}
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
      </div>
    </div>
  );
};

export default HeroAdminDashboardMockup;

