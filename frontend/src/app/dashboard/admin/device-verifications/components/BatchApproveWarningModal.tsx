'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { AdminDeviceVerificationItem } from '@/lib/api/services/deviceVerificationService';

export type BatchWarningMode = 'selected' | 'by-date';

interface BatchApproveWarningModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: BatchWarningMode;
  selectedItems: AdminDeviceVerificationItem[];
  selectedDate: string;
  pendingCountForDate: number;
  expiredCountForDate: number;
  isSubmitting: boolean;
  onConfirmSelected: () => void;
  onConfirmByDate: (includeExpiredSameDay: boolean) => void;
}

export function BatchApproveWarningModal({
  open,
  onOpenChange,
  mode,
  selectedItems,
  selectedDate,
  pendingCountForDate,
  expiredCountForDate,
  isSubmitting,
  onConfirmSelected,
  onConfirmByDate,
}: BatchApproveWarningModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [includeExpiredSameDay, setIncludeExpiredSameDay] = useState(false);

  useEffect(() => {
    if (!open) {
      setAcknowledged(false);
      setIncludeExpiredSameDay(false);
    }
  }, [open]);

  const effectiveCount =
    mode === 'selected'
      ? selectedItems.length
      : pendingCountForDate + (includeExpiredSameDay ? expiredCountForDate : 0);

  const handleConfirm = () => {
    if (!acknowledged || effectiveCount === 0) return;
    if (mode === 'selected') {
      onConfirmSelected();
    } else {
      onConfirmByDate(includeExpiredSameDay);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <DialogHeader className="space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <AlertTriangle size={24} />
          </div>
          <DialogTitle className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
            {mode === 'selected'
              ? `Batch Approve ${selectedItems.length} Student ${selectedItems.length === 1 ? 'Device' : 'Devices'}?`
              : `Approve Device Requests for ${selectedDate}?`}
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {mode === 'selected'
              ? 'You are about to approve multiple student device verification requests simultaneously.'
              : `You are about to approve all eligible student device verification requests sent on ${selectedDate}.`}
          </DialogDescription>
        </DialogHeader>

        {/* High-Visibility Security Warning Box */}
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 p-4 space-y-2 text-xs text-rose-800 dark:text-rose-200">
          <p className="font-black uppercase tracking-wider flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
            <ShieldAlert size={15} className="shrink-0" />
            Security Warning — Batch Approval
          </p>
          <ul className="list-disc pl-4 space-y-1 leading-relaxed">
            <li>
              Approving immediately grants login access to each listed student&apos;s account on their requesting device for today.
            </li>
            <li>
              Verify that these students are physically present in the exam hall / computer lab and authorized to sign in.
            </li>
            <li>
              Your admin name and timestamp will be permanently logged in the verification audit history and sent to each student.
            </li>
          </ul>
        </div>

        {/* Mode-specific details */}
        {mode === 'selected' ? (
          <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 divide-y divide-slate-200/70 dark:divide-slate-800">
            {selectedItems.map((item) => (
              <div
                key={item.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">
                    {item.student.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.student.studentCode} • {item.deviceModel}
                  </p>
                </div>
                <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                  {item.verificationCode}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar size={14} className="text-indigo-600 dark:text-indigo-400" />
                Target Date
              </span>
              <span className="font-mono font-black text-slate-900 dark:text-white">
                {selectedDate}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Active pending requests on this day</span>
              <span className="font-black text-amber-600 dark:text-amber-400">{pendingCountForDate}</span>
            </div>
            {expiredCountForDate > 0 && (
              <label className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeExpiredSameDay}
                  onChange={(e) => setIncludeExpiredSameDay(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Also approve <strong>{expiredCountForDate}</strong> earlier timed-out{' '}
                  {expiredCountForDate === 1 ? 'request' : 'requests'} from {selectedDate} (allows those students to sign right in on the same lab PC today).
                </span>
              </label>
            )}
          </div>
        )}

        {/* Mandatory Acknowledgement Checkbox */}
        <label className="flex items-start gap-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-amber-400 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
            I have verified these students and understand that batch approving immediately unlocks account access for{' '}
            <strong>{effectiveCount}</strong>{' '}
            {effectiveCount === 1 ? 'request' : 'requests'}.
          </span>
        </label>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2.5 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="w-full sm:w-auto rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!acknowledged || effectiveCount === 0 || isSubmitting}
            className="w-full sm:w-auto rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold shadow-md shadow-indigo-600/20 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Approving...
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Confirm Approve ({effectiveCount})
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default BatchApproveWarningModal;

