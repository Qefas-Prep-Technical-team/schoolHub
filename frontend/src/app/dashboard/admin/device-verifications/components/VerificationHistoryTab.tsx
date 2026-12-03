'use client';

import React, { useMemo } from 'react';
import { Monitor, Smartphone, History, Layers, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type {
  AdminDeviceVerificationItem,
  DeviceVerificationStatus,
} from '@/lib/api/services/deviceVerificationService';

interface VerificationHistoryTabProps {
  items: AdminDeviceVerificationItem[];
  isLoading: boolean;
  approvingId: string | null;
  onApproveExpiredToday: (id: string) => void;
}

function getDateGroupLabel(dateVal?: string | Date | null): string {
  if (!dateVal) return 'Undated & Previous Records';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return 'Undated & Previous Records';

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const diffDays = Math.round(
    (today.getTime() - itemDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  }
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getStatusBadgeClass(status: DeviceVerificationStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
    case 'DENIED':
    case 'CANCELLED':
      return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300';
    case 'EXPIRED':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
  }
}

export function VerificationHistoryTab({
  items,
  isLoading,
  approvingId,
  onApproveExpiredToday,
}: VerificationHistoryTabProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const grouped = useMemo(() => {
    const map = new Map<string, AdminDeviceVerificationItem[]>();
    const order: string[] = [];
    for (const item of items) {
      const label = getDateGroupLabel(item.reviewedAt || item.createdAt);
      if (!map.has(label)) {
        map.set(label, []);
        order.push(label);
      }
      map.get(label)!.push(item);
    }
    return order.map((label) => ({ label, items: map.get(label)! }));
  }, [items]);

  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center space-y-3">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
          <History size={28} />
        </div>
        <h3 className="text-base font-black text-slate-900 dark:text-white">
          No Verification History Found
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Accepted, denied, expired, and cancelled student device verification requests will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {grouped.map((section) => (
        <div key={section.label} className="space-y-2.5">
          {/* Standard Date Section Header */}
          <div className="flex items-center gap-2.5 px-1 py-1">
            <div className="size-2 rounded-full bg-indigo-500" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {section.label}
            </h4>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
              {section.items.length} {section.items.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
            <table className="min-w-full divide-y divide-slate-200/80 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Code / Date
                  </th>
                  <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Student
                  </th>
                  <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Device
                  </th>
                  <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Status
                  </th>
                  <th className="p-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Reviewed By / Notes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {section.items.map((item) => {
                  const isMobile = item.deviceType?.toLowerCase().includes('mobile');
                  const canReapproveToday =
                    item.status === 'EXPIRED' && item.requestDate === todayIso;
                  const isApproving = approvingId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="p-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-200">
                            {item.verificationCode}
                          </span>
                          <p className="text-[11px] text-slate-400">
                            {item.requestDate} •{' '}
                            {new Date(item.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.student.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.student.studentCode}
                          {item.student.className ? ` • ${item.student.className}` : ''}
                        </p>
                      </td>
                      <td className="p-4">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          {isMobile ? (
                            <Smartphone size={13} className="text-slate-400 shrink-0" />
                          ) : (
                            <Monitor size={13} className="text-slate-400 shrink-0" />
                          )}
                          <span>{item.deviceModel}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.ipAddress}
                        </p>
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${getStatusBadgeClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                          {item.batchId && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                              <Layers size={10} /> {item.batchId}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="font-bold text-slate-800 dark:text-slate-200">
                              {item.reviewedByName || '—'}
                            </p>
                            {item.denialReason && (
                              <p className="text-[11px] text-rose-600 dark:text-rose-400 max-w-xs">
                                {item.denialReason}
                              </p>
                            )}
                            {item.reviewedAt && (
                              <p className="text-[10px] text-slate-400">
                                {new Date(item.reviewedAt).toLocaleString([], {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })}
                              </p>
                            )}
                          </div>
                          {canReapproveToday && (
                            <Button
                              size="sm"
                              disabled={isApproving}
                              onClick={() => onApproveExpiredToday(item.id)}
                              className="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] h-8 px-3"
                            >
                              {isApproving ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <>
                                  <CheckCircle2 size={12} className="mr-1" />
                                  Approve Today
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export default VerificationHistoryTab;

