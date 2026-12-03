import React from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import {
  X,
  Calendar,
  Clock,
  ShieldCheck,
  Monitor,
  Smartphone,
} from "lucide-react-native";
import { useAdminExamDayDetail } from "@/lib/api/hooks/useDeviceVerification";

interface ExamDayLogsModalProps {
  examDayId: string | null;
  onClose: () => void;
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ExamDayLogsModal({ examDayId, onClose }: ExamDayLogsModalProps) {
  const { data, isLoading } = useAdminExamDayDetail(
    examDayId,
    1,
    Boolean(examDayId)
  );
  const session = data?.session;
  const logs = data?.logs ?? [];

  return (
    <Modal
      visible={Boolean(examDayId)}
      transparent
      animationType="slide"
      onRequestClose={() => {
        onClose();
      }}
    >
      <View className="flex-1 bg-black/60 justify-end">
        <View className="max-h-[88%] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <View className="px-5 py-4 flex-row items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <View className="flex-row items-center gap-2 flex-1">
              <ShieldCheck size={18} color="#059669" />
              <Text
                className="text-base font-black text-slate-900 dark:text-white flex-1"
                numberOfLines={1}
              >
                {session?.title || "Exam Day Audit Log"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <X size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View className="py-16 items-center">
              <ActivityIndicator size="large" color="#059669" />
            </View>
          ) : !session ? (
            <View className="py-12 items-center">
              <Text className="text-xs text-slate-500">
                Could not load Exam Day record.
              </Text>
            </View>
          ) : (
            <ScrollView
              className="px-5 py-4"
              contentContainerStyle={{ paddingBottom: 32 }}
              showsVerticalScrollIndicator={false}
            >
              <View className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-4 gap-2">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <Calendar size={13} color="#4f46e5" />
                    <Text className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {session.examDate}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <Clock size={13} color="#4f46e5" />
                    <Text className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {fmtTime(session.startsAt)} – {fmtTime(session.endsAt)}
                    </Text>
                  </View>
                </View>
                <Text className="text-[11px] text-slate-500">
                  Created by {session.createdByName}
                  {session.endedByName ? ` • Ended by ${session.endedByName}` : ""}
                </Text>
                <View className="flex-row flex-wrap gap-1.5 pt-1">
                  {session.classes.map((c) => (
                    <View
                      key={c.id}
                      className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <Text className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                        {c.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <Text className="text-[11px] font-black uppercase text-slate-500 mb-2">
                Student Sign-Ins ({data?.pagination?.total ?? logs.length})
              </Text>

              {logs.length === 0 ? (
                <View className="py-10 items-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <Text className="text-xs text-slate-500">
                    No student sign-ins recorded yet.
                  </Text>
                </View>
              ) : (
                logs.map((log) => (
                  <View
                    key={log.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-2.5 gap-1.5"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs font-black text-slate-900 dark:text-white">
                        {log.student.name}
                      </Text>
                      <Text className="text-[10px] font-bold text-slate-500">
                        {fmtTime(log.loggedInAt)}
                      </Text>
                    </View>
                    <Text className="text-[11px] text-slate-500">
                      {log.student.studentCode}
                      {log.className ? ` • ${log.className}` : ""}
                    </Text>
                    <View className="flex-row items-center gap-1.5">
                      {log.deviceType === "mobile" ? (
                        <Smartphone size={12} color="#64748b" />
                      ) : (
                        <Monitor size={12} color="#64748b" />
                      )}
                      <Text className="text-[11px] text-slate-600 dark:text-slate-400">
                        {log.deviceModel} • {log.ipAddress}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

