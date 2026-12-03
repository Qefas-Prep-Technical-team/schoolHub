'use client';

import React, { useState } from 'react';
import { School, ShieldAlert, CheckCircle2, Loader2, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useUpdateSchoolDeviceAccess } from '@/lib/api/hooks/useDeviceVerification';

interface SchoolDeviceAccessCardProps {
  isEnabled: boolean;
  hasSchool: boolean;
  schoolName?: string;
}

export function SchoolDeviceAccessCard({
  isEnabled,
  hasSchool,
  schoolName,
}: SchoolDeviceAccessCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const mutation = useUpdateSchoolDeviceAccess();

  const handleToggleChange = (nextValue: boolean) => {
    if (nextValue) {
      setConfirmOpen(true);
    } else {
      mutation.mutate(false);
    }
  };

  const handleConfirmEnable = () => {
    mutation.mutate(true, {
      onSuccess: () => {
        setConfirmOpen(false);
      },
    });
  };

  return (
    <>
      <Card className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-950 overflow-hidden">
        <CardHeader className="px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-zinc-800/80">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
              <School className="text-pink-600 dark:text-pink-400" size={18} />
              Allow Device Access Through School
            </CardTitle>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                isEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
              }`}
            >
              {isEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
          <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
            Let your school administrators confirm new device logins during in-school quizzes and exams when you don&apos;t have your phone.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800 gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                School-Assisted Device Verification
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-xl">
                {hasSchool
                  ? `When turned on, you can choose "School Verification" on the device verification screen and admins at ${schoolName || 'your school'} can approve your login live from their dashboard.`
                  : 'Connect your account to a school first before enabling school-assisted device verification.'}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {mutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin text-pink-600 dark:text-pink-400" />
              )}
              <Switch
                checked={isEnabled}
                onCheckedChange={handleToggleChange}
                disabled={!hasSchool || mutation.isPending}
                aria-label="Allow device access through school"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60 p-3.5 text-xs text-blue-800 dark:text-blue-200">
            <Info size={15} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
            <p className="leading-relaxed">
              Your password is always required first. School-approved lab device logins automatically expire at the end of that day and notify you immediately.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Modal Before Enabling */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader className="space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldAlert size={24} />
            </div>
            <DialogTitle className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Allow School Admin Device Verification?
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              You are about to allow device verification confirmation for your account to be handled by school administrators at{' '}
              <strong className="text-slate-900 dark:text-white">
                {schoolName || 'your school'}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="my-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>Useful for taking quizzes/exams in school labs without your phone or authenticator app.</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>Admins can only approve after you enter your own password, and every approval is logged.</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>You can turn this off anytime from Settings → Security.</span>
            </div>
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={mutation.isPending}
              className="w-full sm:w-auto rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmEnable}
              disabled={mutation.isPending}
              className="w-full sm:w-auto rounded-xl bg-pink-600 hover:bg-pink-700 dark:bg-pink-600 dark:hover:bg-pink-500 text-white font-bold shadow-md shadow-pink-600/20"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enabling...
                </>
              ) : (
                'Confirm & Turn On'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default SchoolDeviceAccessCard;

