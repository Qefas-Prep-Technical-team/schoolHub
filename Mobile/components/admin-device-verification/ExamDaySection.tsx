import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import {
  Sparkles,
  Plus,
  Calendar,
  Clock,
  Users,
  Power,
  StopCircle,
  Eye,
} from "lucide-react-native";
import {
  useToggleExamDay,
  useEndExamDayEarly,
} from "@/lib/api/hooks/useDeviceVerification";
import type { ExamDaySessionItem } from "@/lib/api/services/deviceVerificationService";

interface ExamDaySectionProps {
  items: ExamDaySessionItem[];
  isLoading: boolean;
  onOpenCreate: () => void;
  onInspectDetail: (examDayId: string) => void;
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ExamDaySection({
  items,
  isLoading,
  onOpenCreate,
  onInspectDetail,
}: ExamDaySectionProps) {
  const toggleMutation = useToggleExamDay();
  const endEarlyMutation = useEndExamDayEarly();

  return (
    <View className="gap-3">
      <TouchableOpacity
        onPress={onOpenCreate}
        className="h-12 rounded-2xl bg-emerald-600 flex-row items-center justify-center gap-2"
      >
        <Plus size={16} color="#ffffff" />
        <Text className="text-xs font-black uppercase text-white">
          Set Up Exam Day
        </Text>
      </TouchableOpacity>

      {isLoading ? (
        <View className="py-12 items-center">
          <ActivityIndicator size="large" color="#059669" />
        </View>
      ) : items.length === 0 ? (
        <View className="py-12 items-center gap-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5">
          <Sparkles size={32} color="#10b981" />
          <Text className="text-base font-black text-slate-900 dark:text-white">
            No Exam Day Sessions Yet
          </Text>
          <Text className="text-xs text-slate-500 text-center leading-5">
            Schedule an Exam Day window for selected classes or students so they can access their profile straight away without OTP or 2FA.
          </Text>
        </View>
      ) : (
        items.map((session) => {
          const isExpired = new Date(session.endsAt).getTime() <= Date.now();
          return (
            <View
              key={session.id}
              className={`p-4 rounded-2xl border gap-2.5 ${
                session.isLiveNow
                  ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <View className="flex-row items-start justify-between gap-2">
                <Text className="flex-1 text-sm font-black text-slate-900 dark:text-white">
                  {session.title}
                </Text>
                <View
                  className={`px-2 py-0.5 rounded-full ${
                    session.isLiveNow
                      ? "bg-emerald-600"
                      : session.status === "SCHEDULED"
                        ? "bg-indigo-100 dark:bg-indigo-950"
                        : "bg-slate-200 dark:bg-slate-800"
                  }`}
                >
                  <Text
                    className={`text-[10px] font-black uppercase ${
                      session.isLiveNow
                        ? "text-white"
                        : session.status === "SCHEDULED"
                          ? "text-indigo-700 dark:text-indigo-300"
                          : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {session.isLiveNow ? "LIVE" : session.status}
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap gap-3">
                <View className="flex-row items-center gap-1">
                  <Calendar size={12} color="#6366f1" />
                  <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {session.examDate}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Clock size={12} color="#6366f1" />
                  <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {fmtTime(session.startsAt)} – {fmtTime(session.endsAt)}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Users size={12} color="#10b981" />
                  <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {session.coveredStudentsCount} covered • {session.accessLogCount}{" "}
                    logins
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap gap-1.5">
                {session.classes.map((c) => (
                  <View
                    key={c.id}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800"
                  >
                    <Text className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      {c.name}
                    </Text>
                  </View>
                ))}
              </View>

              <View className="flex-row flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {!isExpired && session.status !== "ENDED" && (
                  <TouchableOpacity
                    onPress={() =>
                      toggleMutation.mutate({
                        examDayId: session.id,
                        isEnabled: !session.isEnabled,
                      })
                    }
                    className="flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800"
                  >
                    <Power size={13} color="#d97706" />
                    <Text className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      {session.isEnabled ? "Turn Off" : "Turn On"}
                    </Text>
                  </TouchableOpacity>
                )}
                {session.isLiveNow && (
                  <TouchableOpacity
                    onPress={() => endEarlyMutation.mutate(session.id)}
                    className="flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800"
                  >
                    <StopCircle size={13} color="#e11d48" />
                    <Text className="text-xs font-bold text-rose-700 dark:text-rose-300">
                      End Now
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => onInspectDetail(session.id)}
                  className="flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800"
                >
                  <Eye size={13} color="#4f46e5" />
                  <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Details & Logs
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

