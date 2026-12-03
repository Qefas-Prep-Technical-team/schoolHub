'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  School,
  Loader2,
  Clock,
  XCircle,
  RefreshCw,
  Wifi,
  ShieldCheck,
  Monitor,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  deviceVerificationService,
  SchoolVerificationRequestData,
  DeviceVerificationStatus,
  CompleteSchoolVerificationResponse,
} from '@/lib/api/services/deviceVerificationService';

interface SchoolVerificationPanelProps {
  preAuthToken: string;
  schoolName?: string;
  authContext?: 'DEVICE' | 'TWO_FACTOR';
  onApprovedComplete: (response: CompleteSchoolVerificationResponse) => void;
  onSwitchToEmailOtp?: () => void;
}

function resolveSocketUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
  let socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  if (!socketUrl) {
    try {
      socketUrl = new URL(apiUrl).origin;
    } catch {
      socketUrl = apiUrl.replace(/\/api$/, '').replace(/\/$/, '');
    }
  }
  if (socketUrl === 'https' || socketUrl === 'http') {
    return 'http://localhost:5000';
  }
  return socketUrl;
}

export function SchoolVerificationPanel({
  preAuthToken,
  schoolName,
  authContext = 'DEVICE',
  onApprovedComplete,
  onSwitchToEmailOtp,
}: SchoolVerificationPanelProps) {
  const [requestData, setRequestData] = useState<SchoolVerificationRequestData | null>(null);
  const [status, setStatus] = useState<DeviceVerificationStatus>('PENDING');
  const [denialReason, setDenialReason] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isLiveSocket, setIsLiveSocket] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const socketRef = useRef<Socket | null>(null);
  const hasCompletedRef = useRef(false);
  const onApprovedRef = useRef(onApprovedComplete);
  onApprovedRef.current = onApprovedComplete;

  const finalizeApprovedLogin = useCallback(
    async (requestId: string) => {
      if (hasCompletedRef.current) return;
      hasCompletedRef.current = true;
      setIsCompleting(true);
      try {
        const res = await deviceVerificationService.completeSchoolVerification(
          requestId,
          preAuthToken
        );
        if (res.success) {
          onApprovedRef.current(res);
        } else {
          hasCompletedRef.current = false;
          setErrorMsg(res.message || 'Could not complete sign-in.');
        }
      } catch (err: unknown) {
        hasCompletedRef.current = false;
        const apiErr = err as { response?: { data?: { message?: string } } };
        setErrorMsg(
          apiErr.response?.data?.message ||
            'Approval received, but completing login failed. Please try signing in again.'
        );
      } finally {
        setIsCompleting(false);
      }
    },
    [preAuthToken]
  );

  const createRequest = useCallback(async () => {
    if (!preAuthToken) {
      setErrorMsg('Your verification session expired. Please return to login.');
      setIsInitializing(false);
      return;
    }

    setIsInitializing(true);
    setErrorMsg(null);
    setDenialReason(null);
    hasCompletedRef.current = false;

    try {
      const res = await deviceVerificationService.requestSchoolVerification(
        preAuthToken,
        authContext
      );
      if (res.success && res.data) {
        setRequestData(res.data);
        setStatus(res.data.status);
        const remaining = Math.max(
          0,
          Math.floor((new Date(res.data.expiresAt).getTime() - Date.now()) / 1000)
        );
        setSecondsLeft(remaining);
      } else {
        setErrorMsg(res.message || 'Unable to create school verification request.');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setErrorMsg(
        apiErr.response?.data?.message ||
          'Failed to send verification request to your school.'
      );
    } finally {
      setIsInitializing(false);
    }
  }, [preAuthToken, authContext]);

  useEffect(() => {
    createRequest();
  }, [createRequest]);

  // Countdown timer
  useEffect(() => {
    if (status !== 'PENDING' || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStatus('EXPIRED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [status, secondsLeft]);

  // Live Socket.IO listener + 5-second fallback status poll
  useEffect(() => {
    const reqId = requestData?.requestId;
    if (!reqId || !preAuthToken || status !== 'PENDING') return;

    const socket = io(resolveSocketUrl(), {
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsLiveSocket(true);
      socket.emit('join:device-verification', {
        requestId: reqId,
        token: preAuthToken,
      });
    });

    socket.on('disconnect', () => {
      setIsLiveSocket(false);
    });

    socket.on(
      'device-verification:resolved',
      (payload: {
        requestId?: string;
        status?: DeviceVerificationStatus;
        reason?: string | null;
      }) => {
        if (payload?.requestId !== reqId) return;
        if (payload.status === 'APPROVED') {
          setStatus('APPROVED');
          toast.success('School administrator approved your device!');
          finalizeApprovedLogin(reqId);
        } else if (payload.status === 'DENIED') {
          setStatus('DENIED');
          setDenialReason(payload.reason || 'Denied by school administrator.');
        } else if (payload.status === 'CANCELLED') {
          setStatus('CANCELLED');
          setDenialReason(payload.reason || 'Request was cancelled.');
        } else if (payload.status === 'EXPIRED') {
          setStatus('EXPIRED');
        }
      }
    );

    // Fallback poll every 5s in case school Wi-Fi blocks WebSockets
    const pollInterval = setInterval(async () => {
      if (hasCompletedRef.current) return;
      try {
        const res = await deviceVerificationService.getSchoolVerificationStatus(
          reqId,
          preAuthToken
        );
        const st = res.data?.status;
        if (st === 'APPROVED') {
          setStatus('APPROVED');
          finalizeApprovedLogin(reqId);
        } else if (st === 'DENIED') {
          setStatus('DENIED');
          setDenialReason(res.data?.denialReason || 'Denied by school administrator.');
        } else if (st === 'EXPIRED' || st === 'CANCELLED') {
          setStatus(st);
          setDenialReason(res.data?.denialReason || null);
        }
      } catch {
        // Ignore transient poll errors while waiting
      }
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      socket.emit('leave:device-verification', reqId);
      socket.disconnect();
      socketRef.current = null;
      setIsLiveSocket(false);
    };
  }, [requestData?.requestId, preAuthToken, status, finalizeApprovedLogin]);

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  if (isInitializing) {
    return (
      <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-pink-600 dark:text-pink-400" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Sending verification request to {schoolName || 'your school'}...
        </p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="py-6 space-y-4 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400">
          <XCircle size={28} />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
          {errorMsg}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={createRequest}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw size={14} /> Try Again
          </button>
          {onSwitchToEmailOtp && (
            <button
              type="button"
              onClick={onSwitchToEmailOtp}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Use Email Code Instead
            </button>
          )}
        </div>
      </div>
    );
  }

  if (status === 'DENIED' || status === 'EXPIRED' || status === 'CANCELLED') {
    const isExpired = status === 'EXPIRED';
    return (
      <div className="py-6 space-y-4 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
          {isExpired ? <Clock size={28} /> : <XCircle size={28} />}
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            {isExpired
              ? 'Verification Request Expired'
              : status === 'DENIED'
                ? 'Request Denied by School'
                : 'Request Cancelled'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {denialReason ||
              (isExpired
                ? 'Your school admin did not confirm within 15 minutes. You can send a fresh request now.'
                : 'Please contact your invigilator or verify with your email code.')}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={createRequest}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw size={14} /> Send New Request
          </button>
          {onSwitchToEmailOtp && (
            <button
              type="button"
              onClick={onSwitchToEmailOtp}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Verify with Email Code
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="py-4 space-y-5 text-center">
      {/* Pulsing Waiting Indicator */}
      <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 rounded-full bg-pink-500/20 animate-ping" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-pink-50 dark:bg-pink-950/60 border border-pink-200 dark:border-pink-800 text-pink-600 dark:text-pink-400 shadow-sm">
          {isCompleting || status === 'APPROVED' ? (
            <ShieldCheck size={30} className="text-emerald-600 dark:text-emerald-400" />
          ) : (
            <School size={30} />
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
          {isCompleting || status === 'APPROVED'
            ? 'Approved! Signing you in...'
            : 'Waiting for School Confirmation'}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Your request has been sent to{' '}
          <strong className="text-slate-900 dark:text-white">
            {requestData?.schoolName || schoolName || 'your school'}
          </strong>
          . Stay on this page — you will be signed in automatically the moment an administrator approves your device.
        </p>
      </div>

      {/* Reference Code Card for Exam Hall Matching */}
      {requestData && (
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Verification Reference Code
          </p>
          <p className="text-2xl sm:text-3xl font-mono font-black tracking-[0.2em] text-pink-600 dark:text-pink-400">
            {requestData.verificationCode}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Monitor size={12} /> {requestData.deviceModel}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> Expires in {formatCountdown(secondsLeft)}
            </span>
          </div>
        </div>
      )}

      {/* Live Status Pill */}
      <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 px-3.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
        {isCompleting ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          <Wifi size={13} className={isLiveSocket ? 'animate-pulse' : ''} />
        )}
        <span>
          {isCompleting
            ? 'Finalizing secure session...'
            : isLiveSocket
              ? 'Listening live for school approval'
              : 'Checking for school approval...'}
        </span>
      </div>
    </div>
  );
}

export default SchoolVerificationPanel;

