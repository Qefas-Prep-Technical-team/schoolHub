'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Users,
  Plus,
  Eye,
  Power,
  StopCircle,
  ShieldCheck,
  Sparkles,
  Loader2,
  ClipboardList,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useAdminExamDays,
  useToggleExamDay,
  useEndExamDayEarly,
} from '@/lib/api/hooks/useDeviceVerification';
import type { ExamDaySessionItem } from '@/lib/api/services/deviceVerificationService';

interface ExamDayTabProps {
  onOpenCreate: () => void;
  onInspectDetail: (examDayId: string) => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ session }: { session: ExamDaySessionItem }) {
  if (session.isLiveNow) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        LIVE ACTIVE
      </span>
    );
  }
  if (session.status === 'SCHEDULED' && session.isEnabled) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
        SCHEDULED
      </span>
    );
  }
  if (session.status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        TURNED OFF
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
      ENDED
    </span>
  );
}

export function ExamDayTab({ onOpenCreate, onInspectDetail }: ExamDayTabProps) {
  const [view, setView] = useState<'upcoming' | 'history' | 'all'>('all');
  const { data, isLoading } = useAdminExamDays({ view, page: 1, limit: 25 });
  const toggleMutation = useToggleExamDay();
  const endEarlyMutation = useEndExamDayEarly();

  const items = data?.items ?? [];
  const stats = data?.stats;

  return (
    <div className="space-y-5">
      {/* Top Action & Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Active Right Now
          </p>
          <p className="text-2xl font-black text-emerald-900 dark:text-emerald-200 mt-1">
            {stats?.activeNowCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Upcoming Scheduled
          </p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {stats?.scheduledCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today&apos;s Exam Day Logins
          </p>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
            {stats?.todayAccessLogsCount ?? 0}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
          {[
            { id: 'all' as const, label: 'All Sessions' },
            { id: 'upcoming' as const, label: 'Active & Upcoming' },
            { id: 'history' as const, label: 'Past Exam Days' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                view === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          onClick={onOpenCreate}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Set Up Exam Day
        </Button>
      </div>

      {/* Session List */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          <span className="text-xs font-medium">Loading Exam Day sessions...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 py-14 px-6 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            No Exam Day Sessions Yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Set up an Exam Day window for specific classes or students so they can log straight into their profile during CBT exams without needing device OTP or 2FA.
          </p>
          <Button
            type="button"
            onClick={onOpenCreate}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 mt-2"
          >
            <Plus className="h-4 w-4" />
            Set Up First Exam Day
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {items.map((session) => {
            const isExpired = new Date(session.endsAt).getTime() <= Date.now();
            const isToggling =
              toggleMutation.isPending && toggleMutation.variables?.examDayId === session.id;
            const isEnding =
              endEarlyMutation.isPending && endEarlyMutation.variables === session.id;

            return (
              <div
                key={session.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                  session.isLiveNow
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/15 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                        {session.title}
                      </h4>
                      <StatusBadge session={session} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                        {session.examDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Clock className="h-3.5 w-3.5 text-indigo-500" />
                        {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-emerald-500" />
                        {session.coveredStudentsCount} student
                        {session.coveredStudentsCount === 1 ? '' : 's'} (
                        {session.targetScope === 'ALL_CLASS_STUDENTS'
                          ? 'All in Class'
                          : 'Selected'}
                        )
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 dark:text-indigo-400">
                        <ClipboardList className="h-3.5 w-3.5" />
                        {session.accessLogCount} sign-in
                        {session.accessLogCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {session.classes.map((c) => (
                        <span
                          key={c.id}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {c.name}
                        </span>
                      ))}
                      <span className="text-[11px] text-slate-400 ml-1">
                        Set up by {session.createdByName}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isExpired && session.status !== 'ENDED' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isToggling}
                        onClick={() =>
                          toggleMutation.mutate({
                            examDayId: session.id,
                            isEnabled: !session.isEnabled,
                          })
                        }
                        className={`rounded-xl text-xs font-bold gap-1.5 ${
                          session.isEnabled
                            ? 'border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40'
                            : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                        {session.isEnabled ? 'Turn Off' : 'Turn On'}
                      </Button>
                    )}

                    {session.isLiveNow && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isEnding}
                        onClick={() => endEarlyMutation.mutate(session.id)}
                        className="rounded-xl text-xs font-bold gap-1.5 border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        {isEnding ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <StopCircle className="h-3.5 w-3.5" />
                        )}
                        End Now
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onInspectDetail(session.id)}
                      className="rounded-xl text-xs font-bold gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details & Logs
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Students covered by an active Exam Day session see an{' '}
          <span className="font-bold text-slate-800 dark:text-slate-200">Exam Day Active</span>{' '}
          indicator while authenticating and proceed straight to their profile after entering their password.
        </p>
      </div>
    </div>
  );
}

