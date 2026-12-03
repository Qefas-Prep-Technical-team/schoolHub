import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { AlertTriangle, CheckSquare, Square, ShieldAlert } from "lucide-react-native";

interface BatchApproveWarningModalProps {
  visible: boolean;
  onClose: () => void;
  mode: "selected" | "by-date";
  selectedCount: number;
  selectedDate: string;
  pendingCountForDate: number;
  expiredCountForDate: number;
  isSubmitting: boolean;
  onConfirmSelected: () => void;
  onConfirmByDate: (includeExpiredSameDay: boolean) => void;
}

export function BatchApproveWarningModal({
  visible,
  onClose,
  mode,
  selectedCount,
  selectedDate,
  pendingCountForDate,
  expiredCountForDate,
  isSubmitting,
  onConfirmSelected,
  onConfirmByDate,
}: BatchApproveWarningModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [includeExpired, setIncludeExpired] = useState(false);

  useEffect(() => {
    if (!visible) {
      setAcknowledged(false);
      setIncludeExpired(false);
    }
  }, [visible]);

  const effectiveCount =
    mode === "selected"
      ? selectedCount
      : pendingCountForDate + (includeExpired ? expiredCountForDate : 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <View className="flex-1 bg-black/60 items-center justify-center px-5">
        <View className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <View className="h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 items-center justify-center mb-3">
            <AlertTriangle size={24} color="#d97706" />
          </View>

          <Text className="text-xl font-black text-slate-900 dark:text-white mb-1.5">
            {mode === "selected"
              ? `Batch Approve ${selectedCount} ${selectedCount === 1 ? "Device" : "Devices"}?`
              : `Approve Requests for ${selectedDate}?`}
          </Text>

          <View className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3.5 my-3 gap-1.5">
            <View className="flex-row items-center gap-1.5">
              <ShieldAlert size={15} color="#e11d48" />
              <Text className="text-xs font-black uppercase text-rose-700 dark:text-rose-300">
                Security Warning
              </Text>
            </View>
            <Text className="text-xs text-rose-800 dark:text-rose-200 leading-5">
              Batch approving immediately unlocks login access for all listed student accounts for today. Confirm these students are physically authorized in the exam hall.
            </Text>
          </View>

          {mode === "by-date" && expiredCountForDate > 0 && (
            <TouchableOpacity
              onPress={() => setIncludeExpired((v) => !v)}
              className="flex-row items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 mb-3"
            >
              {includeExpired ? (
                <CheckSquare size={18} color="#4f46e5" />
              ) : (
                <Square size={18} color="#64748b" />
              )}
              <Text className="flex-1 text-xs text-slate-700 dark:text-slate-300 leading-5">
                Also include {expiredCountForDate} earlier timed-out{" "}
                {expiredCountForDate === 1 ? "request" : "requests"} from {selectedDate}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => setAcknowledged((v) => !v)}
            className="flex-row items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 mb-5"
          >
            {acknowledged ? (
              <CheckSquare size={18} color="#4f46e5" />
            ) : (
              <Square size={18} color="#d97706" />
            )}
            <Text className="flex-1 text-xs font-semibold text-slate-800 dark:text-slate-200 leading-5">
              I confirm these students are authorized and understand this approves{" "}
              {effectiveCount} {effectiveCount === 1 ? "request" : "requests"}.
            </Text>
          </TouchableOpacity>

          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={onClose}
              disabled={isSubmitting}
              className="flex-1 h-12 rounded-2xl border border-slate-200 dark:border-slate-700 items-center justify-center"
            >
              <Text className="font-bold text-sm text-slate-700 dark:text-slate-200">
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                mode === "selected"
                  ? onConfirmSelected()
                  : onConfirmByDate(includeExpired)
              }
              disabled={!acknowledged || effectiveCount === 0 || isSubmitting}
              style={{ opacity: !acknowledged || effectiveCount === 0 || isSubmitting ? 0.5 : 1 }}
              className="flex-1 h-12 rounded-2xl bg-indigo-600 items-center justify-center"
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text className="font-bold text-sm text-white">
                  Approve ({effectiveCount})
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default BatchApproveWarningModal;

