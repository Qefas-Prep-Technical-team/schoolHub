import React, { useState } from "react";
import {
  View,
  Text,
  Switch,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { School, ShieldAlert, CheckCircle2 } from "lucide-react-native";
import { useUpdateSchoolDeviceAccess } from "@/lib/api/hooks/useDeviceVerification";

interface SchoolDeviceAccessCardProps {
  isEnabled: boolean;
  hasSchool: boolean;
  schoolName?: string;
}

export function SchoolDeviceAccessCard({
  isEnabled,
  hasSchool,
  schoolName,
}: SchoolDeviceAccessCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const mutation = useUpdateSchoolDeviceAccess();

  const handleToggle = (nextValue: boolean) => {
    if (nextValue) {
      setConfirmOpen(true);
    } else {
      mutation.mutate(false);
    }
  };

  const handleConfirmEnable = () => {
    mutation.mutate(true, {
      onSuccess: () => setConfirmOpen(false),
    });
  };

  return (
    <>
      <View className="p-6 rounded-[2.5rem] bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800">
        <View className="flex-row items-center justify-between mb-4 px-1">
          <View className="flex-row items-center gap-3 flex-1 pr-2">
            <View className="h-11 w-11 rounded-2xl bg-pink-100 dark:bg-pink-950/60 items-center justify-center">
              <School size={20} color="#db2777" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-black text-slate-900 dark:text-white">
                Allow Device Access Through School
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {hasSchool
                  ? `Let ${schoolName || "your school"} admins confirm device logins during quizzes.`
                  : "Link to a school first to enable this option."}
              </Text>
            </View>
          </View>

          {mutation.isPending ? (
            <ActivityIndicator size="small" color="#db2777" />
          ) : (
            <Switch
              value={isEnabled}
              onValueChange={handleToggle}
              disabled={!hasSchool || mutation.isPending}
              trackColor={{ false: "#cbd5e1", true: "#db2777" }}
              thumbColor="#ffffff"
            />
          )}
        </View>

        <View className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
          <Text className="text-[11px] text-slate-600 dark:text-slate-300 leading-5">
            Your password is always required first. School-approved logins expire at the end of the day and notify you immediately.
          </Text>
        </View>
      </View>

      <Modal
        visible={confirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!mutation.isPending) setConfirmOpen(false);
        }}
      >
        <View className="flex-1 bg-black/60 items-center justify-center px-5">
          <View className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <View className="h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 items-center justify-center mb-4">
              <ShieldAlert size={24} color="#d97706" />
            </View>

            <Text className="text-xl font-black text-slate-900 dark:text-white mb-2">
              Allow School Admin Verification?
            </Text>
            <Text className="text-sm text-slate-600 dark:text-slate-300 leading-5 mb-4">
              You are about to allow device verification confirmation for your account to be handled by school administrators at{" "}
              <Text className="font-bold text-slate-900 dark:text-white">
                {schoolName || "your school"}
              </Text>
              .
            </Text>

            <View className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 gap-2.5 mb-5">
              <View className="flex-row items-start gap-2">
                <CheckCircle2 size={15} color="#10b981" />
                <Text className="flex-1 text-xs text-slate-600 dark:text-slate-300">
                  Ideal for taking in-school quizzes when you don&apos;t have your phone.
                </Text>
              </View>
              <View className="flex-row items-start gap-2">
                <CheckCircle2 size={15} color="#10b981" />
                <Text className="flex-1 text-xs text-slate-600 dark:text-slate-300">
                  Every approval is logged and you can turn this off anytime in Settings.
                </Text>
              </View>
            </View>

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setConfirmOpen(false)}
                disabled={mutation.isPending}
                className="flex-1 h-12 rounded-2xl border border-slate-200 dark:border-slate-700 items-center justify-center"
              >
                <Text className="font-bold text-sm text-slate-700 dark:text-slate-200">
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmEnable}
                disabled={mutation.isPending}
                className="flex-1 h-12 rounded-2xl bg-pink-600 items-center justify-center"
              >
                {mutation.isPending ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="font-bold text-sm text-white">
                    Confirm &amp; Turn On
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default SchoolDeviceAccessCard;

