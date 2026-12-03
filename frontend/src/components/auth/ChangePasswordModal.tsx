'use client';

import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { Lock, Eye, EyeOff, Loader2, Check, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/app/(auth)/login/services/auth-store';
import {
  usePasswordStatus,
  PASSWORD_STATUS_QUERY_KEY,
} from '@/lib/api/hooks/usePasswordStatus';

interface ChangePasswordModalProps {
  children?: React.ReactNode;
  hasPasswordOverride?: boolean;
}

interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
}

interface ChangePasswordResponse {
  success: boolean;
  message?: string;
  data?: {
    hasPassword?: boolean;
    mode?: 'set' | 'change';
  };
}

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (v: string) => /[A-Z]/.test(v) },
  { label: 'One lowercase letter (a-z)', test: (v: string) => /[a-z]/.test(v) },
  { label: 'One number (0-9)', test: (v: string) => /[0-9]/.test(v) },
  { label: 'One special character (!@#$...)', test: (v: string) => /[^A-Za-z0-9]/.test(v) },
];

export default function ChangePasswordModal({
  children,
  hasPasswordOverride,
}: ChangePasswordModalProps) {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();
  const { hasPassword: detectedHasPassword, authProvider } = usePasswordStatus();
  const hasPassword =
    typeof hasPasswordOverride === 'boolean'
      ? hasPasswordOverride
      : detectedHasPassword;

  const isSettingPassword = !hasPassword;

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(isSettingPassword ? 2 : 1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Keep initial step aligned whenever modal opens or password status resolves
  useEffect(() => {
    if (open) {
      setStep(isSettingPassword ? 2 : 1);
    }
  }, [open, isSettingPassword]);

  const changePasswordMutation = useMutation<
    ChangePasswordResponse,
    AxiosError<{ message?: string }>,
    ChangePasswordPayload
  >({
    mutationFn: async (payload) => {
      const response = await apiClient.post<ChangePasswordResponse>(
        '/auth/password/change',
        payload
      );
      return response.data;
    },
    onSuccess: (res) => {
      toast.success(
        res.message ||
          (isSettingPassword
            ? 'Password set successfully! You can now also sign in with email and password.'
            : 'Password updated successfully!')
      );
      updateUser({ hasPassword: true });
      queryClient.invalidateQueries({ queryKey: PASSWORD_STATUS_QUERY_KEY });
      if (user?.id) {
        queryClient.setQueryData([...PASSWORD_STATUS_QUERY_KEY, user.id], {
          hasPassword: true,
          authProvider,
        });
      }
      setStep(1);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOpen(false);
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          (isSettingPassword
            ? 'Failed to set password'
            : 'Failed to update password')
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSettingPassword && !currentPassword) {
      toast.error('Please enter your current password');
      setStep(1);
      return;
    }
    if (!newPassword || !confirmPassword) {
      toast.error('Please fill in all password fields');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    const failedRule = PASSWORD_RULES.find((rule) => !rule.test(newPassword));
    if (failedRule) {
      toast.error(`Password requirement not met: ${failedRule.label}`);
      return;
    }

    changePasswordMutation.mutate({
      ...(isSettingPassword ? {} : { currentPassword }),
      newPassword,
      confirmPassword,
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      setStep(isSettingPassword ? 2 : 1);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleNext = () => {
    if (!currentPassword) {
      toast.error('Please enter your current password');
      return;
    }
    setStep(2);
  };

  const providerLabel =
    authProvider?.toUpperCase() === 'FACEBOOK' ? 'Facebook' : 'Google';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="outline" className="rounded-xl font-bold">
            <Lock size={16} className="mr-2" />
            {isSettingPassword ? 'Set Password' : 'Change Password'}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md rounded-[2rem] p-7 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-950">
        <DialogHeader className="space-y-3 mb-4">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-1">
            {isSettingPassword ? <ShieldCheck size={24} /> : <Lock size={24} />}
          </div>
          <DialogTitle className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {isSettingPassword
              ? 'Set Account Password'
              : step === 1
                ? 'Verify Current Password'
                : 'Set New Password'}
          </DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {isSettingPassword
              ? `Your account was registered with ${providerLabel}. Create a password below so you can sign in with either ${providerLabel} or your email and password.`
              : step === 1
                ? 'Please enter your current password to proceed securely.'
                : 'Enter your new password below to update your credentials.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isSettingPassword && step === 1 ? (
            <div className="space-y-2 animate-in slide-in-from-right-4">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                Current Password
              </Label>
              <div className="relative">
                <Input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="h-12 rounded-2xl pr-12 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  placeholder="Enter current password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <Button
                type="button"
                onClick={handleNext}
                className="w-full h-12 rounded-2xl font-black uppercase tracking-widest text-xs bg-indigo-600 hover:bg-indigo-700 text-white mt-4"
              >
                Next Step
              </Button>
            </div>
          ) : (
            <div className="space-y-4 animate-in slide-in-from-right-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  {isSettingPassword ? 'Password' : 'New Password'}
                </Label>
                <div className="relative">
                  <Input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-12 rounded-2xl pr-12 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    placeholder={isSettingPassword ? 'Create a strong password' : 'Enter new password'}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  {isSettingPassword ? 'Confirm Password' : 'Confirm New Password'}
                </Label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-12 rounded-2xl pr-12 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    placeholder={isSettingPassword ? 'Re-enter your password' : 'Confirm new password'}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Password Requirements Checklist */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Password Requirements
                </p>
                {PASSWORD_RULES.map((rule) => {
                  const passed = rule.test(newPassword);
                  return (
                    <div
                      key={rule.label}
                      className={`flex items-center gap-2 text-xs font-medium ${
                        passed
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          passed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {passed && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span>{rule.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-3 pt-1">
                {!isSettingPassword && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="w-1/3 h-12 rounded-2xl font-bold uppercase tracking-widest text-[10px]"
                  >
                    Back
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="flex-1 h-12 rounded-2xl font-black uppercase tracking-widest text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {changePasswordMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {isSettingPassword ? 'Setting Password...' : 'Updating...'}
                    </>
                  ) : isSettingPassword ? (
                    'Set Password'
                  ) : (
                    'Save Password'
                  )}
                </Button>
              </div>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
