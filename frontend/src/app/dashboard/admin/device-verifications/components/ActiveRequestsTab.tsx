'use client';

import React from 'react';
import {
  CheckCircle2,
  XCircle,
  Monitor,
  Smartphone,
  Clock,
  ShieldCheck,
  Loader2,
  Globe,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AdminDeviceVerificationItem } from '@/lib/api/services/deviceVerificationService';

interface ActiveRequestsTabProps {
  items: AdminDeviceVerificationItem[];
  isLoading: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  approvingId: string | null;
  onApproveSingle: (id: string) => void;
  onRequestDeny: (item: AdminDeviceVerificationItem) => void;
}

function formatRemainingMinutes(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expiring';
  const mins = Math.ceil(diffMs / 60000);
  return `${mins}m left`;
}

export function ActiveRequestsTab({
  items,
  isLoading,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  approvingId,
  onApproveSingle,
  onRequestDeny,
}: ActiveRequestsTabProps) {
  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center space-y-3">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
          <ShieldCheck size={28} />
        </div>
        <h3 className="text-base font-black text-slate-900 dark:text-white">
          No Active Pending Requests
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          When a student selects <strong>School Verification</strong> on their login screen, their request will appear here automatically in real time.
        </p>
      </div>
    );
  }

  const allSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));

  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
      <table className="min-w-full divide-y divide-slate-200/80 dark:divide-slate-800">
        <thead className="bg-slate-50 dark:bg-slate-900">
          <tr>
            <th className="p-4 w-10 text-left">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={onToggleSelectAll}
                aria-label="Select all active requests"
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </th>
            <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
              Ref Code
            </th>
            <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
              Student
            </th>
            <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
              Device &amp; Network
            </th>
            <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
              Requested / Window
            </th>
            <th className="p-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {items.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isApproving = approvingId === item.id;
            const isMobile = item.deviceType?.toLowerCase().includes('mobile');

            return (
              <tr
                key={item.id}
                className={`transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                }`}
              >
                <td className="p-4">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(item.id)}
                    aria-label={`Select ${item.student.name}`}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </td>
                <td className="p-4 whitespace-nowrap">
                  <div className="flex flex-col gap-1">
                    <span className="inline-flex w-fit items-center font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {item.verificationCode}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.authContext === 'TWO_FACTOR' ? '2FA Check' : 'New Device'}
                    </span>
                  </div>
                </td>
                <td className="p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.student.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.student.studentCode}
                      {item.student.className ? ` • ${item.student.className}` : ''}
                    </p>
                  </div>
                </td>
                <td className="p-4">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      {isMobile ? (
                        <Smartphone size={13} className="text-indigo-500 shrink-0" />
                      ) : (
                        <Monitor size={13} className="text-indigo-500 shrink-0" />
                      )}
                      <span>{item.deviceModel}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Globe size={11} className="shrink-0" />
                      <span>
                        {item.ipAddress}
                        {item.location ? ` • ${item.location}` : ''}
                      </span>
                    </p>
                  </div>
                </td>
                <td className="p-4 whitespace-nowrap">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                      <Clock size={10} />
                      {formatRemainingMinutes(item.expiresAt)}
                    </span>
                  </div>
                </td>
                <td className="p-4 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
                    <Button
                      size="sm"
                      disabled={isApproving}
                      onClick={() => onApproveSingle(item.id)}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-3.5 shadow-xs"
                    >
                      {isApproving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 size={14} className="mr-1.5" />
                          Accept
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isApproving}
                      onClick={() => onRequestDeny(item)}
                      className="rounded-xl border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold text-xs h-9 px-3"
                    >
                      <XCircle size={14} className="mr-1" />
                      Deny
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default ActiveRequestsTab;

