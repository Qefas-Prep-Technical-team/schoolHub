'use client';

import React, { useState, useEffect } from 'react';
import { XCircle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { AdminDeviceVerificationItem } from '@/lib/api/services/deviceVerificationService';

interface DenyRequestModalProps {
  item: AdminDeviceVerificationItem | null;
  onClose: () => void;
  isSubmitting: boolean;
  onConfirmDeny: (requestId: string, reason?: string) => void;
}

export function DenyRequestModal({
  item,
  onClose,
  isSubmitting,
  onConfirmDeny,
}: DenyRequestModalProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!item) setReason('');
  }, [item]);

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md rounded-3xl p-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <DialogHeader className="space-y-2.5">
          <div className="h-11 w-11 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <XCircle size={22} />
          </div>
          <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
            Deny Device Verification?
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Deny login verification for{' '}
            <strong className="text-slate-900 dark:text-white">{item?.student.name}</strong>{' '}
            ({item?.verificationCode}) on {item?.deviceModel}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Reason (Optional)
          </Label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Student not present in exam hall or unrecognized location"
            maxLength={300}
            className="min-h-[90px] rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm"
          />
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => item && onConfirmDeny(item.id, reason.trim() || undefined)}
            disabled={isSubmitting || !item}
            className="w-full sm:w-auto rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Denying...
              </>
            ) : (
              'Confirm Deny'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default DenyRequestModal;

