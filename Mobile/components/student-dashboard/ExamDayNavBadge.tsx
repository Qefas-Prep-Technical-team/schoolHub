import React, { useState } from "react";
import { View, Text, TouchableOpacity, Modal } from "react-native";
import { Sparkles, Clock, ShieldCheck, School, X } from "lucide-react-native";
import { useStudentActiveExamDay } from "@/lib/api/hooks/useDeviceVerification";

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ExamDayNavBadge() {
  const { data } = useStudentActiveExamDay(true);
  const [modalVisible, setModalVisible] = useState(false);

  const examDay = data?.active ? data.examDay : null;
  if (!examDay || new Date(examDay.endsAt).getTime() <= Date.now()) {
    return null;
  }

  return (
    <>
      <TouchableOpacity
        onPress={() => setModalVisible(true)}
        activeOpacity={0.85}
        className="mx-6 mb-1 px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 flex-row items-center justify-between gap-2"
      >
        <View className="flex-row items-center gap-2 flex-1">
          <View className="h-2 w-2 rounded-full bg-emerald-500" />
          <Sparkles size={14} color="#059669" />
          <Text
            className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex-1"
            numberOfLines={1}
          >
            Exam Day Bypass Active
          </Text>
        </View>
        <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          {fmtTime(examDay.startsAt)}–{fmtTime(examDay.endsAt)}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setModalVisible(false);
        }}
      >
        <View className="flex-1 bg-black/60 items-center justify-center px-5">
          <View className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 p-6 gap-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-row items-center gap-3 flex-1">
                <View className="h-11 w-11 rounded-2xl bg-emerald-600 items-center justify-center">
                  <ShieldCheck size={22} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Verification Bypass Active
                  </Text>
                  <Text className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                    {examDay.title}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
              >
                <X size={16} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 gap-2">
              <View className="flex-row items-center gap-2">
                <School size={14} color="#059669" />
                <Text className="text-xs font-bold text-slate-800 dark:text-slate-200 flex-1">
                  {examDay.schoolName}
                  {examDay.className ? ` • ${examDay.className}` : ""}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Clock size={14} color="#4f46e5" />
                <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Active {fmtTime(examDay.startsAt)} – {fmtTime(examDay.endsAt)}
                </Text>
              </View>
            </View>

            <Text className="text-xs text-slate-500 dark:text-slate-400 leading-5">
              Your school enabled Exam Day mode for this period. Device OTP and 2FA checks are bypassed until the exam window ends.
            </Text>

            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              className="h-11 rounded-2xl bg-emerald-600 items-center justify-center"
            >
              <Text className="text-sm font-bold text-white">Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

