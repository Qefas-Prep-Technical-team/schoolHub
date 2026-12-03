'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Calendar,
  RefreshCw,
  CheckCheck,
  Clock,
  History,
  Wifi,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Plus,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSocket } from '@/context/SocketContext';
import { useAuthStore } from '@/app/(auth)/login/services/auth-store';
import {
  useAdminDeviceVerifications,
  useApproveDeviceVerification,
  useDenyDeviceVerification,
  useBatchApproveDeviceVerifications,
  useApproveDeviceVerificationsByDate,
  useAdminExamDays,
  deviceVerificationKeys,
} from '@/lib/api/hooks/useDeviceVerification';
import type {
  AdminDeviceVerificationItem,
  DeviceVerificationStatus,
} from '@/lib/api/services/deviceVerificationService';
import { DeviceVerificationStats } from './components/DeviceVerificationStats';
import { ActiveRequestsTab } from './components/ActiveRequestsTab';
import { VerificationHistoryTab } from './components/VerificationHistoryTab';
import {
  BatchApproveWarningModal,
  BatchWarningMode,
} from './components/BatchApproveWarningModal';
import { DenyRequestModal } from './components/DenyRequestModal';
import { ExamDayTab } from './components/ExamDayTab';
import { CreateExamDayModal } from './components/CreateExamDayModal';
import { ExamDayDetailModal } from './components/ExamDayDetailModal';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AdminDeviceVerificationsPage() {
  const queryClient = useQueryClient();
  const { socket, isConnected } = useSocket();
  const { accessToken, user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'active' | 'exam-day' | 'history'>('active');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());
  const [filterByDate, setFilterByDate] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeviceVerificationStatus>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningMode, setWarningMode] = useState<BatchWarningMode>('selected');
  const [denyTarget, setDenyTarget] = useState<AdminDeviceVerificationItem | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [createExamDayOpen, setCreateExamDayOpen] = useState(false);
  const [inspectExamDayId, setInspectExamDayId] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      view: activeTab === 'history' ? ('history' as const) : ('active' as const),
      date: filterByDate ? selectedDate : undefined,
      status: activeTab === 'history' ? statusFilter : 'ALL',
      search: search.trim() || undefined,
      page,
      limit: 20,
    }),
    [activeTab, filterByDate, selectedDate, statusFilter, search, page]
  );

  const { data, isLoading, isFetching, refetch } = useAdminDeviceVerifications(queryParams);
  const { data: examDayOverview } = useAdminExamDays({ view: 'active', page: 1, limit: 5 });
  const approveMutation = useApproveDeviceVerification();
  const denyMutation = useDenyDeviceVerification();
  const batchApproveMutation = useBatchApproveDeviceVerifications();
  const approveByDateMutation = useApproveDeviceVerificationsByDate();

  const activeLiveExamDays = examDayOverview?.activeLiveSessions ?? [];

  const schoolId = data?.schoolId || user?.schools?.[0]?.schoolId || '';

  // Subscribe to live school-admin socket room for instant updates
  useEffect(() => {
    if (!socket || !isConnected || !schoolId || !accessToken) return;

    socket.emit('join:school-admins', { schoolId, token: accessToken });

    const handleNewRequest = (payload: {
      verificationCode?: string;
      student?: { name?: string };
    }) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
      toast.info(
        `New device verification request from ${payload?.student?.name || 'a student'} (${payload?.verificationCode || ''})`,
        { autoClose: 5000 }
      );
    };

    const handleUpdated = () => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.all });
    };

    const handleExamDayUpdated = () => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
    };

    const handleExamDayStudentLogin = (payload: {
      studentName?: string;
      className?: string | null;
    }) => {
      queryClient.invalidateQueries({ queryKey: deviceVerificationKeys.examDaysAll });
      if (payload?.studentName) {
        toast.info(
          `Exam Day sign-in: ${payload.studentName}${payload.className ? ` (${payload.className})` : ''}`,
          { autoClose: 3500 }
        );
      }
    };

    socket.on('device-verification:new-request', handleNewRequest);
    socket.on('device-verification:updated', handleUpdated);
    socket.on('exam-day:updated', handleExamDayUpdated);
    socket.on('exam-day:student-login', handleExamDayStudentLogin);

    return () => {
      socket.off('device-verification:new-request', handleNewRequest);
      socket.off('device-verification:updated', handleUpdated);
      socket.off('exam-day:updated', handleExamDayUpdated);
      socket.off('exam-day:student-login', handleExamDayStudentLogin);
      socket.emit('leave:school-admins', schoolId);
    };
  }, [socket, isConnected, schoolId, accessToken, queryClient]);

  // Clear selections when tab/page/data changes
  useEffect(() => {
    setSelectedIds([]);
  }, [activeTab, page, filterByDate, selectedDate]);

  const items = data?.items ?? [];
  const summary = data?.summary ?? {
    activePendingCount: 0,
    pendingOnSelectedDate: 0,
    expiredOnSelectedDate: 0,
    approvedTodayCount: 0,
    deniedTodayCount: 0,
    totalHistoryCount: 0,
    selectedDate,
  };
  const pagination = data?.pagination ?? {
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  };

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.includes(i.id)),
    [items, selectedIds]
  );

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (items.length > 0 && items.every((i) => selectedIds.includes(i.id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const handleApproveSingle = (id: string) => {
    setApprovingId(id);
    approveMutation.mutate(id, {
      onSettled: () => setApprovingId(null),
      onSuccess: () => {
        setSelectedIds((prev) => prev.filter((x) => x !== id));
      },
    });
  };

  const handleConfirmDeny = (requestId: string, reason?: string) => {
    denyMutation.mutate(
      { requestId, reason },
      {
        onSuccess: () => {
          setDenyTarget(null);
          setSelectedIds((prev) => prev.filter((x) => x !== requestId));
        },
      }
    );
  };

  const handleOpenBatchSelectedWarning = () => {
    if (selectedIds.length === 0) return;
    setWarningMode('selected');
    setWarningModalOpen(true);
  };

  const handleOpenApproveByDateWarning = () => {
    setWarningMode('by-date');
    setWarningModalOpen(true);
  };

  const handleConfirmBatchSelected = () => {
    batchApproveMutation.mutate(selectedIds, {
      onSuccess: () => {
        setWarningModalOpen(false);
        setSelectedIds([]);
      },
    });
  };

  const handleConfirmApproveByDate = (includeExpiredSameDay: boolean) => {
    approveByDateMutation.mutate(
      { date: selectedDate, includeExpiredSameDay },
      {
        onSuccess: () => {
          setWarningModalOpen(false);
          setSelectedIds([]);
        },
      }
    );
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
              <ShieldCheck size={22} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Student Device Verification
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${isConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                }`}
            >
              <Wifi size={11} className={isConnected ? 'animate-pulse' : ''} />
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
            Approve or deny student device login requests during in-school quizzes and review full approval history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs h-10 px-4"
          >
            <RefreshCw size={14} className={`mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            type="button"
            onClick={() => setCreateExamDayOpen(true)}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 px-4 shadow-md shadow-emerald-600/20"
          >
            <Plus size={14} className="mr-1.5" />
            Set Up Exam Day
          </Button>
          <Button
            type="button"
            onClick={handleOpenApproveByDateWarning}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold text-xs h-10 px-4 shadow-md shadow-indigo-600/20"
          >
            <Calendar size={14} className="mr-1.5" />
            Approve Requests for {selectedDate}
          </Button>
        </div>
      </div>

      {/* Live Exam Day Active Banner */}
      {activeLiveExamDays.length > 0 && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  Exam Day Active
                </span>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {activeLiveExamDays.map((s) => s.title).join(' • ')}
                </p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Verification bypass is live for{' '}
                <span className="font-bold">
                  {activeLiveExamDays.reduce((acc, s) => acc + s.coveredCount, 0)} student(s)
                </span>{' '}
                ({activeLiveExamDays.reduce((acc, s) => acc + s.accessLogCount, 0)} logged in so far). Ends at{' '}
                {new Date(activeLiveExamDays[0].endsAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                .
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setActiveTab('exam-day')}
            className="rounded-xl border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold text-xs shrink-0"
          >
            Manage Exam Day
          </Button>
        </div>
      )}

      {/* Stats */}
      <DeviceVerificationStats
        activePendingCount={summary.activePendingCount}
        approvedTodayCount={summary.approvedTodayCount}
        deniedTodayCount={summary.deniedTodayCount}
        totalHistoryCount={summary.totalHistoryCount}
      />

      {/* Main Workspace Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm p-4 sm:p-6 space-y-5">
        {/* Tabs + Batch Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 w-fit">
            <button
              type="button"
              onClick={() => {
                setActiveTab('active');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'active'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <Clock size={14} />
              <span>Active Requests</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${activeTab === 'active'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  }`}
              >
                {summary.activePendingCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('exam-day');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'exam-day'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <Sparkles size={14} />
              <span>Exam Day</span>
              {activeLiveExamDays.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-black ${activeTab === 'exam-day'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                  {activeLiveExamDays.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('history');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'history'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <History size={14} />
              <span>History</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${activeTab === 'history'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
              >
                {summary.totalHistoryCount}
              </span>
            </button>
          </div>

          {activeTab === 'active' && selectedIds.length > 0 && (
            <Button
              type="button"
              onClick={handleOpenBatchSelectedWarning}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 px-4 shadow-md shadow-emerald-600/20"
            >
              <CheckCheck size={15} className="mr-1.5" />
              Batch Accept Selected ({selectedIds.length})
            </Button>
          )}
        </div>

        {/* Filters Row (Active Requests & History only) */}
        {activeTab !== 'exam-day' && (
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search student name, code, reference code (DV-...), or device..."
                className="pl-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 h-10">
                <Calendar size={14} className="text-indigo-500 shrink-0" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setFilterByDate(true);
                    setPage(1);
                  }}
                  aria-label="Filter by date"
                  className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 outline-none"
                />
                {filterByDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterByDate(false);
                      setPage(1);
                    }}
                    className="text-[10px] font-black uppercase text-rose-500 hover:underline cursor-pointer"
                  >
                    All
                  </button>
                )}
              </div>

              {activeTab === 'history' && (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'ALL' | DeviceVerificationStatus);
                    setPage(1);
                  }}
                  aria-label="Filter history status"
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="APPROVED">Approved</option>
                  <option value="DENIED">Denied</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              )}
            </div>
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'exam-day' ? (
          <ExamDayTab
            onOpenCreate={() => setCreateExamDayOpen(true)}
            onInspectDetail={(id) => setInspectExamDayId(id)}
          />
        ) : activeTab === 'active' ? (
          <ActiveRequestsTab
            items={items}
            isLoading={isLoading}
            selectedIds={selectedIds}
            onToggleSelect={handleToggleSelect}
            onToggleSelectAll={handleToggleSelectAll}
            approvingId={approvingId}
            onApproveSingle={handleApproveSingle}
            onRequestDeny={setDenyTarget}
          />
        ) : (
          <VerificationHistoryTab
            items={items}
            isLoading={isLoading}
            approvingId={approvingId}
            onApproveExpiredToday={handleApproveSingle}
          />
        )}

        {/* Pagination */}
        {activeTab !== 'exam-day' && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg h-8 px-2.5"
              >
                <ChevronLeft size={14} /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="rounded-lg h-8 px-2.5"
              >
                Next <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Batch Approve & Approve-by-Date Warning Modal */}
      <BatchApproveWarningModal
        open={warningModalOpen}
        onOpenChange={setWarningModalOpen}
        mode={warningMode}
        selectedItems={selectedItems}
        selectedDate={selectedDate}
        pendingCountForDate={summary.pendingOnSelectedDate}
        expiredCountForDate={summary.expiredOnSelectedDate}
        isSubmitting={batchApproveMutation.isPending || approveByDateMutation.isPending}
        onConfirmSelected={handleConfirmBatchSelected}
        onConfirmByDate={handleConfirmApproveByDate}
      />

      {/* Single Request Deny Modal */}
      <DenyRequestModal
        item={denyTarget}
        onClose={() => setDenyTarget(null)}
        isSubmitting={denyMutation.isPending}
        onConfirmDeny={handleConfirmDeny}
      />

      {/* Create Exam Day Modal */}
      <CreateExamDayModal
        open={createExamDayOpen}
        onOpenChange={setCreateExamDayOpen}
      />

      {/* Exam Day Stored Details & Access Logs Modal */}
      <ExamDayDetailModal
        examDayId={inspectExamDayId}
        onClose={() => setInspectExamDayId(null)}
      />
    </div>
  );
}

