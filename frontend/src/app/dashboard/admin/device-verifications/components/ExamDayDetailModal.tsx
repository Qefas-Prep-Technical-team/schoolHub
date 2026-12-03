'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Users,
  Monitor,
  Smartphone,
  ShieldCheck,
  Loader2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAdminExamDayDetail } from '@/lib/api/hooks/useDeviceVerification';

interface ExamDayDetailModalProps {
  examDayId: string | null;
  onClose: () => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ExamDayDetailModal({ examDayId, onClose }: ExamDayDetailModalProps) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminExamDayDetail(examDayId, page, Boolean(examDayId));

  const session = data?.session;
  const logs = data?.logs ?? [];
  const pagination = data?.pagination;

  return (
    <Dialog open={Boolean(examDayId)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
          <DialogTitle className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {session?.title || 'Exam Day Details & Audit Log'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Stored Exam Day configuration, targeted roster, and every student login recorded under this window.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            <span className="text-xs font-medium">Loading Exam Day audit record...</span>
          </div>
        ) : !session ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Exam Day session could not be loaded.
          </div>
        ) : (
          <div className="px-6 py-5 space-y-5">
            {/* Stored Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Status
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {session.isLiveNow ? 'LIVE ACTIVE' : session.status}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Exam Date
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {session.examDate}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Period
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <UserCheck className="h-3 w-3" /> Configured By
                </p>
                <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white truncate">
                  {session.createdByName}
                </p>
                {session.endedByName && (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                    Ended by {session.endedByName}
                  </p>
                )}
              </div>
            </div>

            {/* Targeted Classes & Students */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Targeted Classes ({session.classes.length})
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                  {session.targetScope === 'ALL_CLASS_STUDENTS'
                    ? 'All Students in Class(es)'
                    : `${session.selectedStudents.length} Specific Students`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {session.classes.map((c) => (
                  <span
                    key={c.id}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    {c.name} ({c.studentCount})
                  </span>
                ))}
              </div>
              {session.targetScope === 'SELECTED_STUDENTS' &&
                session.selectedStudents.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                      Selected Students
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {session.selectedStudents.map((s) => (
                        <span
                          key={s.id}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60"
                        >
                          {s.name} ({s.studentCode})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              {session.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                  <span className="font-bold">Notes:</span> {session.notes}
                </p>
              )}
            </div>

            {/* Stored Student Sign-In Logs */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Recorded Exam Day Sign-Ins ({pagination?.total ?? logs.length})
                </h4>
              </div>

              {logs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    No student sign-ins recorded under this Exam Day session yet.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 px-3">Student</th>
                          <th className="py-2.5 px-3">Device & IP</th>
                          <th className="py-2.5 px-3">Bypassed</th>
                          <th className="py-2.5 px-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {logs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-2.5 px-3">
                              <p className="font-bold text-slate-900 dark:text-white">
                                {log.student.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {log.student.studentCode}
                                {log.className ? ` • ${log.className}` : ''}
                              </p>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                {log.deviceType === 'mobile' ? (
                                  <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                                ) : (
                                  <Monitor className="h-3.5 w-3.5 text-slate-400" />
                                )}
                                <span className="truncate max-w-[180px]">{log.deviceModel}</span>
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {log.osVersion} • {log.ipAddress}
                              </p>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1">
                                {log.bypassedDeviceCheck && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                    Device Check
                                  </span>
                                )}
                                {log.bypassed2FA && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                                    2FA
                                  </span>
                                )}
                                {!log.bypassedDeviceCheck && !log.bypassed2FA && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    Exam Day Sign-In
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatDateTime(log.loggedInAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="h-8 rounded-lg"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="h-8 rounded-lg"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

