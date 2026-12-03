import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { runAfterInteractions } from "@/lib/utils/afterInteractions";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import {
  ChevronLeft,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Calendar,
  Search,
  CheckSquare,
  Square,
  Monitor,
  Smartphone,
  Clock,
  CheckCheck,
  Sparkles,
} from "lucide-react-native";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useNetwork } from "@/hooks/use-network";
import {
  useAdminDeviceVerifications,
  useApproveDeviceVerification,
  useDenyDeviceVerification,
  useBatchApproveDeviceVerifications,
  useApproveDeviceVerificationsByDate,
  useAdminExamDays,
} from "@/lib/api/hooks/useDeviceVerification";
import type { AdminDeviceVerificationItem } from "@/lib/api/services/deviceVerificationService";
import { BatchApproveWarningModal } from "@/components/admin-device-verification/BatchApproveWarningModal";
import { ExamDaySection } from "@/components/admin-device-verification/ExamDaySection";
import { CreateExamDayModal } from "@/components/admin-device-verification/CreateExamDayModal";
import { ExamDayLogsModal } from "@/components/admin-device-verification/ExamDayLogsModal";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const base = new Date(`${iso}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return toIsoDate(base);
}

export default function AdminDeviceVerificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const { isConnected } = useNetwork();

  const [activeTab, setActiveTab] = useState<"active" | "exam-day" | "history">("active");
  const [selectedDate, setSelectedDate] = useState<string>(toIsoDate(new Date()));
  const [filterByDate, setFilterByDate] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const [warningMode, setWarningMode] = useState<"selected" | "by-date">("selected");
  const [createExamDayOpen, setCreateExamDayOpen] = useState(false);
  const [inspectExamDayId, setInspectExamDayId] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      view: activeTab === "history" ? ("history" as const) : ("active" as const),
      date: filterByDate ? selectedDate : undefined,
      search: search.trim() || undefined,
      page: 1,
      limit: 30,
    }),
    [activeTab, filterByDate, selectedDate, search]
  );

  const { data, isLoading, refetch } = useAdminDeviceVerifications(queryParams);
  const {
    data: examDayData,
    isLoading: isExamDayLoading,
    refetch: refetchExamDays,
  } = useAdminExamDays({ view: "all", page: 1, limit: 20 });
  const approveMutation = useApproveDeviceVerification();
  const denyMutation = useDenyDeviceVerification();
  const batchApproveMutation = useBatchApproveDeviceVerifications();
  const approveByDateMutation = useApproveDeviceVerificationsByDate();

  const liveExamDays = examDayData?.activeLiveSessions ?? [];
  const examDayItems = examDayData?.items ?? [];

  // Deferred refresh on screen focus guarded by network state
  useFocusEffect(
    useCallback(() => {
      if (!isConnected) return;
      return runAfterInteractions(() => {
        refetch();
        refetchExamDays();
      });
    }, [isConnected, refetch, refetchExamDays])
  );

  const onRefresh = useCallback(async () => {
    if (!isConnected) return;
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchExamDays()]);
    } finally {
      setRefreshing(false);
    }
  }, [isConnected, refetch, refetchExamDays]);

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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirmSelected = () => {
    if (!isConnected || selectedIds.length === 0) return;
    batchApproveMutation.mutate(selectedIds, {
      onSuccess: () => {
        setWarningOpen(false);
        setSelectedIds([]);
      },
    });
  };

  const handleConfirmByDate = (includeExpiredSameDay: boolean) => {
    if (!isConnected) return;
    approveByDateMutation.mutate(
      { date: selectedDate, includeExpiredSameDay },
      {
        onSuccess: () => {
          setWarningOpen(false);
          setSelectedIds([]);
        },
      }
    );
  };

  const renderCard = (item: AdminDeviceVerificationItem) => {
    const isSelected = selectedIds.includes(item.id);
    const isMobile = item.deviceType?.toLowerCase().includes("mobile");

    return (
      <View
        key={item.id}
        className={`p-4 rounded-2xl border mb-3 ${
          isSelected
            ? "bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700"
            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
        }`}
      >
        <View className="flex-row items-start justify-between gap-2 mb-2.5">
          <View className="flex-row items-center gap-2.5 flex-1">
            {activeTab === "active" && (
              <TouchableOpacity onPress={() => toggleSelect(item.id)}>
                {isSelected ? (
                  <CheckSquare size={20} color="#4f46e5" />
                ) : (
                  <Square size={20} color="#94a3b8" />
                )}
              </TouchableOpacity>
            )}
            <View className="flex-1">
              <Text className="text-sm font-black text-slate-900 dark:text-white">
                {item.student.name}
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400">
                {item.student.studentCode}
                {item.student.className ? ` • ${item.student.className}` : ""}
              </Text>
            </View>
          </View>

          <View className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800">
            <Text className="text-xs font-black text-indigo-700 dark:text-indigo-300">
              {item.verificationCode}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2 mb-2">
          {isMobile ? (
            <Smartphone size={13} color="#64748b" />
          ) : (
            <Monitor size={13} color="#64748b" />
          )}
          <Text className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex-1">
            {item.deviceModel} • {item.ipAddress}
          </Text>
        </View>

        <View className="flex-row items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <View className="flex-row items-center gap-1.5">
            <Clock size={12} color="#64748b" />
            <Text className="text-[11px] font-semibold text-slate-500">
              {item.requestDate} •{" "}
              {new Date(item.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>

          {activeTab === "active" ? (
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => approveMutation.mutate(item.id)}
                disabled={approveMutation.isPending || !isConnected}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 flex-row items-center gap-1"
              >
                <CheckCircle2 size={13} color="#ffffff" />
                <Text className="text-xs font-bold text-white">Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => denyMutation.mutate({ requestId: item.id })}
                disabled={denyMutation.isPending || !isConnected}
                className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/50 flex-row items-center gap-1"
              >
                <XCircle size={13} color="#e11d48" />
                <Text className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  Deny
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              className={`px-2.5 py-1 rounded-md ${
                item.status === "APPROVED"
                  ? "bg-emerald-100 dark:bg-emerald-950/50"
                  : item.status === "DENIED" || item.status === "CANCELLED"
                    ? "bg-rose-100 dark:bg-rose-950/50"
                    : "bg-amber-100 dark:bg-amber-950/50"
              }`}
            >
              <Text
                className={`text-[10px] font-black uppercase ${
                  item.status === "APPROVED"
                    ? "text-emerald-700 dark:text-emerald-300"
                    : item.status === "DENIED" || item.status === "CANCELLED"
                      ? "text-rose-700 dark:text-rose-300"
                      : "text-amber-700 dark:text-amber-300"
                }`}
              >
                {item.status}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: isDark ? "#020617" : "#f8fafc",
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      {/* Header */}
      <View className="px-5 py-4 flex-row items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
        >
          <ChevronLeft size={22} color={isDark ? "#f8fafc" : "#0f172a"} />
        </TouchableOpacity>
        <Text className="flex-1 px-3 text-center text-base font-black text-slate-900 dark:text-white">
          Student Device Verification
        </Text>
        <View className="h-10 w-10 items-center justify-center">
          <ShieldCheck size={20} color="#4f46e5" />
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Live Exam Day Banner */}
        {liveExamDays.length > 0 && (
          <TouchableOpacity
            onPress={() => setActiveTab("exam-day")}
            className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 mb-4 flex-row items-center gap-3"
          >
            <View className="h-9 w-9 rounded-xl bg-emerald-600 items-center justify-center">
              <Sparkles size={16} color="#ffffff" />
            </View>
            <View className="flex-1">
              <Text className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">
                Exam Day Active
              </Text>
              <Text
                className="text-xs font-extrabold text-slate-900 dark:text-white"
                numberOfLines={1}
              >
                {liveExamDays.map((s) => s.title).join(" • ")}
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Summary Row */}
        <View className="flex-row gap-3 mb-4">
          <View className="flex-1 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50">
            <Text className="text-[10px] font-black uppercase text-slate-500">
              Active Pending
            </Text>
            <Text className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {summary.activePendingCount}
            </Text>
          </View>
          <View className="flex-1 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/50">
            <Text className="text-[10px] font-black uppercase text-slate-500">
              Approved Today
            </Text>
            <Text className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {summary.approvedTodayCount}
            </Text>
          </View>
          <View className="flex-1 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50">
            <Text className="text-[10px] font-black uppercase text-slate-500">
              Denied Today
            </Text>
            <Text className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
              {summary.deniedTodayCount}
            </Text>
          </View>
        </View>

        {/* Date Filter & Approve-by-Date Bar */}
        <View className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 gap-3">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => {
                setSelectedDate((d) => shiftIsoDate(d, -1));
                setFilterByDate(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Prev Day
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setFilterByDate((f) => !f)}
              className="flex-row items-center gap-1.5"
            >
              <Calendar size={14} color="#4f46e5" />
              <Text className="text-xs font-black text-slate-900 dark:text-white">
                {selectedDate} {filterByDate ? "(Filtered)" : "(All)"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setSelectedDate((d) => shiftIsoDate(d, 1));
                setFilterByDate(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Next Day
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => {
              setWarningMode("by-date");
              setWarningOpen(true);
            }}
            className="h-10 rounded-xl bg-indigo-600 flex-row items-center justify-center gap-2"
          >
            <Calendar size={14} color="#ffffff" />
            <Text className="text-xs font-bold text-white">
              Approve Requests for {selectedDate}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View className="flex-row p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4">
          <TouchableOpacity
            onPress={() => {
              setActiveTab("active");
              setSelectedIds([]);
            }}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === "active" ? "bg-indigo-600" : ""
            }`}
          >
            <Text
              className={`text-[11px] font-black uppercase ${
                activeTab === "active"
                  ? "text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Active ({summary.activePendingCount})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setActiveTab("exam-day");
              setSelectedIds([]);
            }}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === "exam-day" ? "bg-emerald-600" : ""
            }`}
          >
            <Text
              className={`text-[11px] font-black uppercase ${
                activeTab === "exam-day"
                  ? "text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Exam Day{liveExamDays.length > 0 ? ` (${liveExamDays.length})` : ""}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setActiveTab("history");
              setSelectedIds([]);
            }}
            className={`flex-1 py-2.5 rounded-xl items-center ${
              activeTab === "history" ? "bg-indigo-600" : ""
            }`}
          >
            <Text
              className={`text-[11px] font-black uppercase ${
                activeTab === "history"
                  ? "text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              History ({summary.totalHistoryCount})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === "exam-day" ? (
          <ExamDaySection
            items={examDayItems}
            isLoading={isExamDayLoading}
            onOpenCreate={() => setCreateExamDayOpen(true)}
            onInspectDetail={(id) => setInspectExamDayId(id)}
          />
        ) : (
          <>
            {/* Search */}
            <View className="flex-row items-center px-3.5 h-11 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 gap-2">
              <Search size={16} color="#94a3b8" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search student, code, or DV-xxxx..."
                placeholderTextColor="#94a3b8"
                className="flex-1 text-sm text-slate-900 dark:text-white"
              />
            </View>

            {/* Batch Accept Bar */}
            {activeTab === "active" && selectedIds.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setWarningMode("selected");
                  setWarningOpen(true);
                }}
                className="h-11 rounded-2xl bg-emerald-600 flex-row items-center justify-center gap-2 mb-4"
              >
                <CheckCheck size={16} color="#ffffff" />
                <Text className="text-xs font-black uppercase text-white">
                  Batch Accept Selected ({selectedIds.length})
                </Text>
              </TouchableOpacity>
            )}

            {/* List */}
            {isLoading ? (
              <View className="py-16 items-center">
                <ActivityIndicator size="large" color="#4f46e5" />
              </View>
            ) : items.length === 0 ? (
              <View className="py-16 items-center gap-2">
                <ShieldCheck size={36} color="#94a3b8" />
                <Text className="text-base font-black text-slate-900 dark:text-white">
                  {activeTab === "active" ? "No Active Requests" : "No History Records"}
                </Text>
                <Text className="text-xs text-slate-500 text-center px-6">
                  {activeTab === "active"
                    ? "Pull down to refresh when students send device verification requests."
                    : "Approved, denied, and expired requests will appear here."}
                </Text>
              </View>
            ) : (
              items.map(renderCard)
            )}
          </>
        )}
      </ScrollView>

      <BatchApproveWarningModal
        visible={warningOpen}
        onClose={() => setWarningOpen(false)}
        mode={warningMode}
        selectedCount={selectedIds.length}
        selectedDate={selectedDate}
        pendingCountForDate={summary.pendingOnSelectedDate}
        expiredCountForDate={summary.expiredOnSelectedDate}
        isSubmitting={
          batchApproveMutation.isPending || approveByDateMutation.isPending
        }
        onConfirmSelected={handleConfirmSelected}
        onConfirmByDate={handleConfirmByDate}
      />

      <CreateExamDayModal
        visible={createExamDayOpen}
        onClose={() => setCreateExamDayOpen(false)}
      />

      <ExamDayLogsModal
        examDayId={inspectExamDayId}
        onClose={() => setInspectExamDayId(null)}
      />
    </View>
  );
}

