'use client';

import React from 'react';
import { Clock, CheckCircle2, XCircle, History } from 'lucide-react';

interface DeviceVerificationStatsProps {
  activePendingCount: number;
  approvedTodayCount: number;
  deniedTodayCount: number;
  totalHistoryCount: number;
}

export function DeviceVerificationStats({
  activePendingCount,
  approvedTodayCount,
  deniedTodayCount,
  totalHistoryCount,
}: DeviceVerificationStatsProps) {
  const cards = [
    {
      label: 'Active Pending',
      value: activePendingCount,
      icon: Clock,
      iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      border: 'border-amber-200/70 dark:border-amber-800/40',
    },
    {
      label: 'Approved Today',
      value: approvedTodayCount,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      border: 'border-emerald-200/70 dark:border-emerald-800/40',
    },
    {
      label: 'Denied Today',
      value: deniedTodayCount,
      icon: XCircle,
      iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      border: 'border-rose-200/70 dark:border-rose-800/40',
    },
    {
      label: 'Total History',
      value: totalHistoryCount,
      icon: History,
      iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      border: 'border-slate-200/80 dark:border-slate-800',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-2xl bg-white dark:bg-slate-900/90 border ${card.border} p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3`}
          >
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {card.value}
              </p>
            </div>
            <div className={`p-3 rounded-xl shrink-0 ${card.iconBg}`}>
              <Icon className="h-5 w-5" strokeWidth={2.25} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default DeviceVerificationStats;

