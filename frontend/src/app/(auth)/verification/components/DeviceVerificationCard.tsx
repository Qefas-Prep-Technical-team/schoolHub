'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useRequestCode, useVerifyCode, useResendCode } from '../services/useVerificationMutations';
import { useLoginMutation } from '../../login/services/use-auth-mutations';
import { useAuthStore } from '../../login/services/auth-store';
import CodeInputGroup from './CodeInputGroup';
import VerifyButton from './VerifyButton';
import MetaText from './MetaText';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Loader2, Smartphone, ShieldAlert, Mail, School } from 'lucide-react';
import { getRoleTheme } from '@/lib/theme/roleTheme';
import { SchoolVerificationPanel } from './SchoolVerificationPanel';
import type { CompleteSchoolVerificationResponse } from '@/lib/api/services/deviceVerificationService';

export default function DeviceVerificationCard() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const email = searchParams.get('email');
  const userType = searchParams.get('userType');
  const roleTheme = getRoleTheme(userType);

  const [verificationCode, setVerificationCode] = useState('');
  const [isCodeComplete, setIsCodeComplete] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [verifyMethod, setVerifyMethod] = useState<'email' | 'school'>('email');
  const [preAuthToken, setPreAuthToken] = useState('');
  const [canUseSchoolVerification, setCanUseSchoolVerification] = useState(false);
  const [schoolName, setSchoolName] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedToken = sessionStorage.getItem('preAuthToken') || '';
    const urlSchoolVerify = searchParams.get('schoolVerify') === 'true';
    const storedSchoolVerify =
      sessionStorage.getItem('allowSchoolDeviceVerification') === 'true';
    const resolvedSchoolName =
      searchParams.get('schoolName') ||
      sessionStorage.getItem('schoolDeviceVerificationName') ||
      undefined;

    setPreAuthToken(storedToken);
    setSchoolName(resolvedSchoolName);
    const isStudent = (userType || '').toUpperCase() === 'STUDENT';
    setCanUseSchoolVerification(
      Boolean(isStudent && storedToken && (urlSchoolVerify || storedSchoolVerify))
    );
  }, [searchParams, userType]);

  const handleSchoolApprovedComplete = (response: CompleteSchoolVerificationResponse) => {
    const resData = response?.data;
    const token = resData?.accessToken || resData?.token;
    const userData = resData?.user;
    const returnedUserType = (resData?.userRole || userType || 'STUDENT').toUpperCase();

    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('preAuthToken');
      sessionStorage.removeItem('allowSchoolDeviceVerification');
      sessionStorage.removeItem('schoolDeviceVerificationName');
      if (resData?.refreshToken) {
        localStorage.setItem('qefas_refresh_token', resData.refreshToken);
      }
    }

    const pendingRedirect =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('redirect') ||
          sessionStorage.getItem('pendingJoinRedirect')
        : null;

    if (pendingRedirect && typeof window !== 'undefined') {
      sessionStorage.removeItem('pendingJoinRedirect');
    }

    if (token && userData) {
      useAuthStore.getState().setAuth(
        {
          ...userData,
          userType: returnedUserType as 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PARENT',
          name: userData.name || (email ? email.split('@')[0] : 'Student'),
        },
        token
      );
      useAuthStore.getState().setHasCompletedOnboarding(true);
    }

    setIsSuccess(true);

    setTimeout(() => {
      if (pendingRedirect) {
        router.push(pendingRedirect);
        return;
      }
      router.push('/dashboard/student');
    }, 1500);
  };

  const { mutate: requestCode } = useRequestCode();
  const { mutate: verifyCode, isPending: isVerifying } = useVerifyCode();
  const { mutateAsync: resendCode } = useResendCode();
  const loginMutation = useLoginMutation();

  // Request device verification code automatically when component mounts
  const hasRequested = useRef(false);

  useEffect(() => {
    const shouldRequest = searchParams.get('requestCode') === 'true';

    if (shouldRequest && !hasRequested.current && email && userType) {
      hasRequested.current = true;
      requestCode({ email, userType, isDeviceVerification: true });

      // Clean up URL to prevent resending on manual refresh/reload
      const newParams = new URLSearchParams(searchParams.toString());
      newParams.delete('requestCode');
      const newUrl = `${window.location.pathname}?${newParams.toString()}`;
      window.history.replaceState({}, '', newUrl);
    }
  }, [email, userType, searchParams, requestCode]);

  const handleCodeComplete = (code: string) => {
    setVerificationCode(code);
    setIsCodeComplete(code.length === 6);
  };

  const handleVerify = () => {
    if (email && verificationCode.length === 6 && userType) {
      verifyCode(
        { email, code: verificationCode, userType },
        {
          onSuccess: (response: any) => {
            const resData = response?.data;
            const token = resData?.token || resData?.accessToken || resData?.data?.token || resData?.data?.accessToken;
            const userData = resData?.user || resData?.data?.user;
            const returnedUserType = (resData?.userRole || userType || 'ADMIN').toUpperCase();

            // Clear temporary preAuthToken and retrieve any pending redirect
            if (typeof window !== 'undefined') {
              sessionStorage.removeItem('preAuthToken');
            }

            const pendingRedirect =
              typeof window !== 'undefined'
                ? new URLSearchParams(window.location.search).get('redirect') || sessionStorage.getItem('pendingJoinRedirect')
                : null;

            if (pendingRedirect && typeof window !== 'undefined') {
              sessionStorage.removeItem('pendingJoinRedirect');
            }

            if (token && userData) {
              const fullUser = {
                ...userData,
                userType: returnedUserType as any,
                name: userData.name || userData.fullName || email.split('@')[0],
              };
              useAuthStore.getState().setAuth(fullUser, token);
              // Recognized device sign-in: skip onboarding tour
              useAuthStore.getState().setHasCompletedOnboarding(true);
            }

            setIsSuccess(true);

            setTimeout(() => {
              if (pendingRedirect) {
                router.push(pendingRedirect);
                return;
              }

              switch (returnedUserType) {
                case 'TEACHER':
                  router.push('/dashboard/teacher');
                  break;
                case 'STUDENT':
                  router.push('/dashboard/student');
                  break;
                case 'PARENT':
                  router.push('/dashboard/parent');
                  break;
                case 'ADMIN':
                  if (userData && !userData.plan && !userData.isSchoolOwner) {
                    router.push('/select-plan');
                  } else {
                    router.push('/dashboard/admin');
                  }
                  break;
                default:
                  router.push('/dashboard');
                  break;
              }
            }, 1500);
          },
        }
      );
    }
  };

  const handleResendCode = async () => {
    if (email && userType) {
      try {
        await resendCode({ email, userType, isDeviceVerification: true });
      } catch (error) {
        console.error('Device resend failed:', error);
      }
    }
  };

  // Redirect if no email provided
  useEffect(() => {
    if (!email) {
      router.push('/login');
    }
  }, [email, router]);

  if (!email) {
    return (
      <div className="w-full rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl p-8 border border-slate-200 dark:border-slate-800 shadow-2xl text-center">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          No active session email found for device verification.
        </p>
        <button
          onClick={() => router.push('/login')}
          className="mt-4 text-xs font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden w-full rounded-3xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-2xl p-8 sm:p-10 border border-slate-200/80 dark:border-slate-800/80 shadow-2xl shadow-slate-200/50 dark:shadow-none">
      <AnimatePresence>
        {isSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/95 dark:bg-slate-950/95 backdrop-blur-md p-8 text-center"
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", damping: 15 }}
              className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 mb-4"
            >
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            </motion.div>
            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-2xl font-black text-slate-900 dark:text-white"
            >
              Device Authorized!
            </motion.h2>
            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mt-2 text-sm text-slate-500 dark:text-slate-400 font-medium"
            >
              Signing you into your workspace…
            </motion.p>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mt-6 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Please wait</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="text-center space-y-3">
        {userType && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <span className={`h-2 w-2 rounded-full ${roleTheme.accentBg}`}></span>
            <span className={`text-[10px] font-black uppercase tracking-widest ${roleTheme.activeNavText}`}>
              {roleTheme.label} Security Check
            </span>
          </div>
        )}
        <div className="flex items-center justify-center gap-2">
          <Smartphone className="w-6 h-6 text-amber-500" />
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Verify New Device
          </h1>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400 font-medium">
          {verifyMethod === 'school' ? (
            <>
              Confirm this device through your school administrator at{' '}
              <span className="font-bold text-slate-900 dark:text-slate-100">
                {schoolName || 'your school'}
              </span>
              .
            </>
          ) : (
            <>
              We detected an unrecognized device or login location. Enter the security code sent to{' '}
              <span className="font-bold text-slate-900 dark:text-slate-100 underline decoration-amber-500/30">
                {email}
              </span>{' '}
              to authorize this session.
            </>
          )}
        </p>
      </div>

      {/* Verification Method Switcher for Students with School Verification Enabled */}
      {canUseSchoolVerification && (
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1.5 border border-slate-200/80 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => setVerifyMethod('email')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition-all cursor-pointer ${
              verifyMethod === 'email'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Mail size={14} />
            <span>Email Code</span>
          </button>
          <button
            type="button"
            onClick={() => setVerifyMethod('school')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold transition-all cursor-pointer ${
              verifyMethod === 'school'
                ? 'bg-pink-600 text-white shadow-sm shadow-pink-600/20'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <School size={14} />
            <span>School Verification</span>
          </button>
        </div>
      )}

      {verifyMethod === 'school' && canUseSchoolVerification ? (
        <div className="mt-4">
          <SchoolVerificationPanel
            preAuthToken={preAuthToken}
            schoolName={schoolName}
            authContext="DEVICE"
            onApprovedComplete={handleSchoolApprovedComplete}
            onSwitchToEmailOtp={() => setVerifyMethod('email')}
          />
        </div>
      ) : (
        <>
          <div className="mt-8 flex justify-center">
            <CodeInputGroup
              email={email}
              onCodeComplete={handleCodeComplete}
            />
          </div>

          <div className="mt-8">
            <VerifyButton
              label={isVerifying || loginMutation.isPending ? "Authorizing Device..." : "Authorize Device & Continue"}
              userType={userType}
              disabled={!isCodeComplete || isVerifying || loginMutation.isPending || isSuccess}
              onClick={handleVerify}
            />
          </div>

          <MetaText
            initialSeconds={60}
            onResend={handleResendCode}
          />
        </>
      )}
    </div>
  );
}
