import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from "react-native";
import {
  Sparkles,
  Calendar,
  Clock,
  Users,
  CheckSquare,
  Square,
  AlertTriangle,
  Search,
  X,
} from "lucide-react-native";
import {
  useExamDaySetupOptions,
  useCreateExamDay,
} from "@/lib/api/hooks/useDeviceVerification";
import type { ExamDayTargetScope } from "@/lib/api/services/deviceVerificationService";

interface CreateExamDayModalProps {
  visible: boolean;
  onClose: () => void;
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDate(iso: string, days: number): string {
  const base = new Date(`${iso}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function toTimeText(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function buildIso(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).toISOString();
}

export function CreateExamDayModal({ visible, onClose }: CreateExamDayModalProps) {
  const { data: options, isLoading: loadingOptions } = useExamDaySetupOptions(visible);
  const createMutation = useCreateExamDay();

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [examDate, setExamDate] = useState(getTodayIso());
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("14:00");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [targetScope, setTargetScope] =
    useState<ExamDayTargetScope>("ALL_CLASS_STUDENTS");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (!visible) {
      setTitle("");
      setNotes("");
      setExamDate(getTodayIso());
      setStartTime("08:00");
      setEndTime("14:00");
      setSelectedClassIds([]);
      setTargetScope("ALL_CLASS_STUDENTS");
      setSelectedStudentIds([]);
      setStudentSearch("");
      setAcknowledged(false);
    }
  }, [visible]);

  const classes = useMemo(() => options?.classes ?? [], [options?.classes]);

  const availableStudents = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; studentCode: string; className: string }
    >();
    for (const cls of classes) {
      if (!selectedClassIds.includes(cls.id)) continue;
      for (const s of cls.students) {
        if (!map.has(s.id)) {
          map.set(s.id, {
            id: s.id,
            name: s.name,
            studentCode: s.studentCode,
            className: cls.displayName,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [classes, selectedClassIds]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return availableStudents;
    return availableStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
    );
  }, [availableStudents, studentSearch]);

  useEffect(() => {
    const valid = new Set(availableStudents.map((s) => s.id));
    setSelectedStudentIds((prev) => prev.filter((id) => valid.has(id)));
  }, [availableStudents]);

  const applyPreset = (preset: "now2h" | "morning" | "afternoon" | "fullday") => {
    if (preset === "now2h") {
      const now = new Date();
      const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      setExamDate(getTodayIso());
      setStartTime(toTimeText(now));
      setEndTime(toTimeText(later));
    } else if (preset === "morning") {
      setStartTime("08:00");
      setEndTime("12:00");
    } else if (preset === "afternoon") {
      setStartTime("12:00");
      setEndTime("16:00");
    } else {
      setStartTime("07:30");
      setEndTime("17:00");
    }
  };

  const toggleClass = (id: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const isTimeFormatValid =
    /^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime);
  const startsAtIso = isTimeFormatValid ? buildIso(examDate, startTime) : "";
  const endsAtIso = isTimeFormatValid ? buildIso(examDate, endTime) : "";
  const isRangeValid =
    isTimeFormatValid &&
    new Date(endsAtIso).getTime() > new Date(startsAtIso).getTime();

  const coveredCount =
    targetScope === "ALL_CLASS_STUDENTS"
      ? availableStudents.length
      : selectedStudentIds.length;

  const canSubmit =
    title.trim().length >= 2 &&
    isRangeValid &&
    selectedClassIds.length > 0 &&
    (targetScope === "ALL_CLASS_STUDENTS" || selectedStudentIds.length > 0) &&
    acknowledged &&
    !createMutation.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      const res = await createMutation.mutateAsync({
        title: title.trim(),
        notes: notes.trim() || undefined,
        examDate,
        startsAt: startsAtIso,
        endsAt: endsAtIso,
        classIds: selectedClassIds,
        targetScope,
        studentIds: targetScope === "SELECTED_STUDENTS" ? selectedStudentIds : [],
        confirmedWarning: true,
      });
      if (res.success) {
        onClose();
      }
    } catch {
      // Handled by hook toast
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!createMutation.isPending) onClose();
      }}
    >
      <View className="flex-1 bg-black/60 justify-end">
        <View className="max-h-[90%] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          {/* Header */}
          <View className="px-5 py-4 flex-row items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <View className="flex-row items-center gap-2.5 flex-1">
              <View className="h-9 w-9 rounded-xl bg-emerald-600 items-center justify-center">
                <Sparkles size={18} color="#ffffff" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-black text-slate-900 dark:text-white">
                  Set Up Exam Day
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Bypass student verification for an exam period
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              disabled={createMutation.isPending}
              className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <X size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView
            className="px-5 py-4"
            contentContainerStyle={{ paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Title */}
            <Text className="text-[11px] font-black uppercase text-slate-500 mb-1.5">
              Exam Period Title *
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. JSS3 Mathematics CBT"
              placeholderTextColor="#94a3b8"
              className="h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white mb-4"
            />

            {/* Date & Period */}
            <View className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-4 gap-3">
              <View className="flex-row items-center justify-between">
                <TouchableOpacity
                  onPress={() => setExamDate((d) => shiftDate(d, -1))}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Prev
                  </Text>
                </TouchableOpacity>
                <View className="flex-row items-center gap-1.5">
                  <Calendar size={14} color="#4f46e5" />
                  <Text className="text-xs font-black text-slate-900 dark:text-white">
                    {examDate}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setExamDate((d) => shiftDate(d, 1))}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Next
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="flex-row flex-wrap gap-1.5">
                {[
                  { id: "now2h" as const, label: "Start Now (2h)" },
                  { id: "morning" as const, label: "08:00-12:00" },
                  { id: "afternoon" as const, label: "12:00-16:00" },
                  { id: "fullday" as const, label: "07:30-17:00" },
                ].map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => applyPreset(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <Text className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold text-slate-500 mb-1">
                    Start (HH:MM)
                  </Text>
                  <View className="flex-row items-center px-3 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1.5">
                    <Clock size={13} color="#64748b" />
                    <TextInput
                      value={startTime}
                      onChangeText={setStartTime}
                      placeholder="08:00"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </View>
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-bold text-slate-500 mb-1">
                    End (HH:MM)
                  </Text>
                  <View className="flex-row items-center px-3 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-1.5">
                    <Clock size={13} color="#64748b" />
                    <TextInput
                      value={endTime}
                      onChangeText={setEndTime}
                      placeholder="14:00"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Classes */}
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-1.5">
                <Users size={14} color="#4f46e5" />
                <Text className="text-[11px] font-black uppercase text-slate-500">
                  Pick Class(es) *
                </Text>
              </View>
              {classes.length > 0 && (
                <TouchableOpacity
                  onPress={() =>
                    setSelectedClassIds(
                      selectedClassIds.length === classes.length
                        ? []
                        : classes.map((c) => c.id)
                    )
                  }
                >
                  <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {selectedClassIds.length === classes.length
                      ? "Clear All"
                      : "Select All"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {loadingOptions ? (
              <ActivityIndicator size="small" color="#4f46e5" className="my-4" />
            ) : (
              <View className="flex-row flex-wrap gap-2 mb-4">
                {classes.map((cls) => {
                  const selected = selectedClassIds.includes(cls.id);
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      onPress={() => toggleClass(cls.id)}
                      className={`px-3 py-2 rounded-xl border flex-row items-center gap-1.5 ${
                        selected
                          ? "bg-indigo-600 border-indigo-600"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          selected
                            ? "text-white"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {cls.displayName} ({cls.studentCount})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Target Scope */}
            {selectedClassIds.length > 0 && (
              <View className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-4 gap-3">
                <Text className="text-[11px] font-black uppercase text-slate-500">
                  Student Selection
                </Text>
                <View className="flex-row gap-2">
                  <TouchableOpacity
                    onPress={() => setTargetScope("ALL_CLASS_STUDENTS")}
                    className={`flex-1 p-3 rounded-xl border ${
                      targetScope === "ALL_CLASS_STUDENTS"
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <Text className="text-xs font-extrabold text-slate-900 dark:text-white">
                      All Students
                    </Text>
                    <Text className="text-[10px] text-slate-500 mt-0.5">
                      {availableStudents.length} enrolled
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setTargetScope("SELECTED_STUDENTS")}
                    className={`flex-1 p-3 rounded-xl border ${
                      targetScope === "SELECTED_STUDENTS"
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <Text className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Pick Students
                    </Text>
                    <Text className="text-[10px] text-slate-500 mt-0.5">
                      {selectedStudentIds.length} picked
                    </Text>
                  </TouchableOpacity>
                </View>

                {targetScope === "SELECTED_STUDENTS" && (
                  <View className="gap-2">
                    <View className="flex-row items-center px-3 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 gap-2">
                      <Search size={14} color="#94a3b8" />
                      <TextInput
                        value={studentSearch}
                        onChangeText={setStudentSearch}
                        placeholder="Search students..."
                        placeholderTextColor="#94a3b8"
                        className="flex-1 text-xs text-slate-900 dark:text-white"
                      />
                    </View>
                    <View className="max-h-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <ScrollView nestedScrollEnabled>
                        {filteredStudents.map((st) => {
                          const checked = selectedStudentIds.includes(st.id);
                          return (
                            <TouchableOpacity
                              key={st.id}
                              onPress={() => toggleStudent(st.id)}
                              className="flex-row items-center gap-2.5 px-3 py-2.5 border-b border-slate-100 dark:border-slate-800"
                            >
                              {checked ? (
                                <CheckSquare size={16} color="#4f46e5" />
                              ) : (
                                <Square size={16} color="#94a3b8" />
                              )}
                              <View className="flex-1">
                                <Text className="text-xs font-bold text-slate-900 dark:text-white">
                                  {st.name}
                                </Text>
                                <Text className="text-[10px] text-slate-500">
                                  {st.studentCode} • {st.className}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Notes */}
            <Text className="text-[11px] font-black uppercase text-slate-500 mb-1.5">
              Notes (Optional)
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. ICT Lab A"
              placeholderTextColor="#94a3b8"
              className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white mb-4"
            />

            {/* Warning Confirmation */}
            <TouchableOpacity
              onPress={() => setAcknowledged((v) => !v)}
              className="flex-row items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 mb-5"
            >
              {acknowledged ? (
                <CheckSquare size={18} color="#059669" />
              ) : (
                <Square size={18} color="#d97706" />
              )}
              <View className="flex-1 gap-1">
                <View className="flex-row items-center gap-1">
                  <AlertTriangle size={12} color="#d97706" />
                  <Text className="text-[11px] font-black uppercase text-amber-700 dark:text-amber-300">
                    Security Confirmation
                  </Text>
                </View>
                <Text className="text-xs text-slate-700 dark:text-slate-300 leading-5">
                  I confirm bypassing device verification for {coveredCount}{" "}
                  student{coveredCount === 1 ? "" : "s"} on {examDate} (
                  {startTime}–{endTime}). All logins are audited.
                </Text>
              </View>
            </TouchableOpacity>

            {/* Submit */}
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!canSubmit}
              style={{ opacity: canSubmit ? 1 : 0.5 }}
              className="h-12 rounded-2xl bg-emerald-600 items-center justify-center"
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text className="text-sm font-black text-white">
                  Activate Exam Day
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

