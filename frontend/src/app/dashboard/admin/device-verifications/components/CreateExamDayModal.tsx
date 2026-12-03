'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Users,
  CheckSquare,
  Square,
  Search,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useExamDaySetupOptions,
  useCreateExamDay,
} from '@/lib/api/hooks/useDeviceVerification';
import type { ExamDayTargetScope } from '@/lib/api/services/deviceVerificationService';

interface CreateExamDayModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getTodayLocalIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toTimeInput(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function buildIsoFromDateAndTime(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const local = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return local.toISOString();
}

export function CreateExamDayModal({ open, onOpenChange }: CreateExamDayModalProps) {
  const { data: options, isLoading: loadingOptions } = useExamDaySetupOptions(open);
  const createMutation = useCreateExamDay();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [examDate, setExamDate] = useState<string>(getTodayLocalIso());
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('14:00');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [targetScope, setTargetScope] = useState<ExamDayTargetScope>('ALL_CLASS_STUDENTS');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (!open) {
      setTitle('');
      setNotes('');
      setExamDate(getTodayLocalIso());
      setStartTime('08:00');
      setEndTime('14:00');
      setSelectedClassIds([]);
      setTargetScope('ALL_CLASS_STUDENTS');
      setSelectedStudentIds([]);
      setStudentSearch('');
      setAcknowledged(false);
    }
  }, [open]);

  const classes = useMemo(() => options?.classes ?? [], [options?.classes]);

  const availableStudents = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email: string; studentCode: string; className: string }
    >();
    for (const cls of classes) {
      if (!selectedClassIds.includes(cls.id)) continue;
      for (const s of cls.students) {
        if (!map.has(s.id)) {
          map.set(s.id, { ...s, className: cls.displayName });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [classes, selectedClassIds]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return availableStudents;
    return availableStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
    );
  }, [availableStudents, studentSearch]);

  // Prune student selections if their class was unchecked
  useEffect(() => {
    const validIds = new Set(availableStudents.map((s) => s.id));
    setSelectedStudentIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [availableStudents]);

  const toggleClass = (classId: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const applyPreset = (preset: 'next2h' | 'morning' | 'afternoon' | 'fullday') => {
    if (preset === 'next2h') {
      const now = new Date();
      const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      setExamDate(getTodayLocalIso());
      setStartTime(toTimeInput(now));
      setEndTime(toTimeInput(later));
    } else if (preset === 'morning') {
      setStartTime('08:00');
      setEndTime('12:00');
    } else if (preset === 'afternoon') {
      setStartTime('12:00');
      setEndTime('16:00');
    } else {
      setStartTime('07:30');
      setEndTime('17:00');
    }
  };

  const coveredCount =
    targetScope === 'ALL_CLASS_STUDENTS'
      ? availableStudents.length
      : selectedStudentIds.length;

  const startsAtIso = buildIsoFromDateAndTime(examDate, startTime);
  const endsAtIso = buildIsoFromDateAndTime(examDate, endTime);
  const isTimeRangeValid = new Date(endsAtIso).getTime() > new Date(startsAtIso).getTime();

  const canSubmit =
    title.trim().length >= 2 &&
    isTimeRangeValid &&
    selectedClassIds.length > 0 &&
    (targetScope === 'ALL_CLASS_STUDENTS' || selectedStudentIds.length > 0) &&
    acknowledged &&
    !createMutation.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    const res = await createMutation.mutateAsync({
      title: title.trim(),
      notes: notes.trim() || undefined,
      examDate,
      startsAt: startsAtIso,
      endsAt: endsAtIso,
      classIds: selectedClassIds,
      targetScope,
      studentIds: targetScope === 'SELECTED_STUDENTS' ? selectedStudentIds : [],
      confirmedWarning: true,
    });
    if (res.success) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !createMutation.isPending && onOpenChange(v)}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-50/80 via-white to-indigo-50/70 dark:from-emerald-950/30 dark:via-slate-900 dark:to-indigo-950/30">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-extrabold text-slate-900 dark:text-white">
                Set Up Exam Day Mode
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-600 dark:text-slate-400">
                Allow targeted students to sign straight into their profile without device OTP or 2FA during a scheduled exam window.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5">
          {/* Exam Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Exam Period Title *
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. JSS3 Mathematics CBT Mock Exam"
              className="h-11 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          {/* Date & Time Window */}
          <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Exam Date & Active Period *
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'next2h' as const, label: 'Start Now (2h)' },
                  { id: 'morning' as const, label: '08:00 – 12:00' },
                  { id: 'afternoon' as const, label: '12:00 – 16:00' },
                  { id: 'fullday' as const, label: '07:30 – 17:00' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Day
                </label>
                <Input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Start Time
                </label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> End Time
                </label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            {!isTimeRangeValid && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                End time must be later than start time.
              </p>
            )}
          </div>

          {/* Class Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Pick Class(es) *
              </label>
              {classes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedClassIds(
                      selectedClassIds.length === classes.length
                        ? []
                        : classes.map((c) => c.id)
                    )
                  }
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {selectedClassIds.length === classes.length ? 'Clear All' : 'Select All Classes'}
                </button>
              )}
            </div>

            {loadingOptions ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 py-4">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading school classes...
              </div>
            ) : classes.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                No classes found for your school yet. Create classes and enroll students first.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                {classes.map((cls) => {
                  const selected = selectedClassIds.includes(cls.id);
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleClass(cls.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${selected
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                        }`}
                    >
                      <span>{cls.displayName}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] ${selected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                      >
                        {cls.studentCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student Target Scope */}
          {selectedClassIds.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950/40">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                Which Students Should Bypass Verification?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTargetScope('ALL_CLASS_STUDENTS')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${targetScope === 'ALL_CLASS_STUDENTS'
                      ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                >
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    All Students in Selected Class(es)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Covers all {availableStudents.length} active enrolled student
                    {availableStudents.length === 1 ? '' : 's'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetScope('SELECTED_STUDENTS')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${targetScope === 'SELECTED_STUDENTS'
                      ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                >
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Pick Specific Students
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Choose individual students ({selectedStudentIds.length} selected)
                  </p>
                </button>
              </div>

              {targetScope === 'SELECTED_STUDENTS' && (
                <div className="space-y-2.5 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search student name, code, or email..."
                        className="h-9 pl-8 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSelectedStudentIds(availableStudents.map((s) => s.id))
                      }
                      className="h-9 text-xs rounded-xl"
                    >
                      Select All ({availableStudents.length})
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedStudentIds([])}
                      className="h-9 text-xs rounded-xl"
                    >
                      Clear
                    </Button>
                  </div>

                  <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredStudents.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">
                        No students match your search in the selected class(es).
                      </p>
                    ) : (
                      filteredStudents.map((st) => {
                        const checked = selectedStudentIds.includes(st.id);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => toggleStudent(st.id)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${checked
                                ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                              }`}
                          >
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {st.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {st.studentCode} • {st.className}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Optional Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Exam Hall / Invigilator Notes (Optional)
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. ICT Lab A & B — supervised by Mr. Okafor"
              className="h-10 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>

          {/* Security Notice & Acknowledgement */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <p className="font-extrabold">Exam Day Security Notice</p>
                <p className="mt-0.5">
                  During this time window, covered students only need their email and password to access their profile (device OTP & 2FA are bypassed). Every login is logged for auditing and automatically reverts once the exam window ends.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAcknowledged((v) => !v)}
              className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 text-left cursor-pointer"
            >
              {acknowledged ? (
                <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Square className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                I confirm this Exam Day period for {coveredCount} student
                {coveredCount === 1 ? '' : 's'} on {examDate} ({startTime} – {endTime}).
              </span>
            </button>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={createMutation.isPending}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
          >
            {createMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Activate Exam Day
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

