/**
 * Email / device verification, mirroring the web's EmailVerificationCard and
 * DeviceVerificationCard:
 *  - reason=email  → confirm a new or unverified account
 *  - reason=device → confirm an unrecognised device (preAuthToken present)
 * On success the backend returns a session (accessToken + refreshToken), which
 * we use to sign the user straight in instead of sending them back to login.
 */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { apiClient } from '../../lib/api/client';
import { Button } from '../../components/ui/button';
import { ArrowLeft, MailCheck, ShieldCheck, School, Mail } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColorScheme } from 'nativewind';
import LottieView from 'lottie-react-native';
import { CodeInput } from '@/components/auth/CodeInput';
import { SchoolVerificationWaitView } from '@/components/auth/SchoolVerificationWaitView';
import type { CompleteSchoolVerificationResponse } from '@/lib/api/services/deviceVerificationService';
import { completeSignIn, displayName, readAuthPayload } from '@/lib/auth/session';
import { getAuthBackground, getRoleTheme, toAppRole } from '@/lib/theme/roleTheme';
import { showErrorToast, showSuccessToast } from '@/lib/utils/toast';

export default function VerificationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    userType?: string;
    requestCode?: string;
    reason?: string;
    preAuthToken?: string;
    schoolVerify?: string;
    schoolName?: string;
  }>();
  const email = params.email ?? '';
  const userType = (params.userType ?? '').toUpperCase();
  const preAuthToken = params.preAuthToken || '';
  const isDevice = params.reason === 'device' || Boolean(preAuthToken);
  const canUseSchoolVerify =
    isDevice &&
    userType === 'STUDENT' &&
    Boolean(preAuthToken) &&
    params.schoolVerify === 'true';
  const schoolName = params.schoolName || undefined;
  const [verifyMethod, setVerifyMethod] = useState<'email' | 'school'>('email');

  const role = toAppRole(userType) ?? 'student';
  const theme = getRoleTheme(role);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accent = isDark ? theme.light : theme.primary;

  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const hasRequested = useRef(false);
  const isSubmitting = useRef(false);
  const lottieRef = useRef<LottieView>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (params.requestCode === 'true' && !hasRequested.current && email && userType) {
      hasRequested.current = true;
      requestVerificationCode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isSuccess) setTimeout(() => lottieRef.current?.play(), 100);
  }, [isSuccess]);

  const requestVerificationCode = async (isResend: boolean) => {
    try {
      await apiClient.post('/auth/request-code', { email, userType, isDeviceVerification: isDevice });
      setCountdown(60);
      if (isResend) showSuccessToast({ title: 'Code sent', message: `A new code is on its way to ${email}.` });
    } catch (error: any) {
      setApiError(error.response?.data?.message || 'Failed to send verification code.');
    }
  };

  /** Fallback for older backends that don't return a session from verify-code. */
  const loginWithPreAuthToken = async () => {
    const res = await apiClient.post('/auth/login', { email, userType, preAuthToken });
    return readAuthPayload(res.data);
  };

  const handleVerify = async (value = code) => {
    if (value.length !== 6 || isSubmitting.current) return;

    isSubmitting.current = true;
    setIsLoading(true);
    setApiError(null);
    try {
      const res = await apiClient.post('/auth/verify-code', { email, code: value, userType });
      let session = readAuthPayload(res.data);
      if (!session.accessToken && preAuthToken) {
        session = await loginWithPreAuthToken().catch(() => session);
      }

      setIsSuccess(true);

      setTimeout(async () => {
        if (!session.accessToken) {
          // Verified but no session returned: sign in manually
          router.replace('/(auth)/login');
          return;
        }
        const actualRole = session.userRole || userType;
        const user = session.user;
        await completeSignIn({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          role: actualRole,
          name: displayName(user, email),
          // Web: new admins without a plan (and not the school owner) pick a plan
          needsPlan: toAppRole(actualRole) === 'admin' && Boolean(user) && !user.plan && !user.isSchoolOwner,
        });
      }, 1500);
    } catch (error: any) {
      setCode('');
      const message = error.response?.data?.message || 'Failed to verify code.';
      setApiError(message);
      showErrorToast({ title: 'Verification failed', message });
    } finally {
      setIsLoading(false);
      isSubmitting.current = false;
    }
  };

  const onCodeChange = (value: string) => {
    setCode(value);
    setApiError(null);
    if (value.length === 6) handleVerify(value);
  };

  const handleSchoolApprovedComplete = async (
    res: CompleteSchoolVerificationResponse
  ) => {
    const resData = res.data;
    if (!resData?.accessToken) {
      router.replace('/(auth)/login');
      return;
    }
    setIsSuccess(true);
    setTimeout(async () => {
      await completeSignIn({
        accessToken: resData.accessToken,
        refreshToken: resData.refreshToken,
        role: resData.userRole || 'STUDENT',
        name: displayName(resData.user, email),
        needsPlan: false,
      });
    }, 1500);
  };

  const backToLogin = () => router.replace('/(auth)/login');

  if (!email) {
    return (
      <LinearGradient colors={getAuthBackground(role, isDark)} style={{ flex: 1 }}>
        <SafeAreaView className="flex-1 items-center justify-center p-6">
          <Text className="font-lexend text-slate-600 dark:text-slate-400 text-center mb-4">
            No email provided for verification.
          </Text>
          <Button onPress={backToLogin}>Back to Login</Button>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const HeaderIcon = isDevice ? ShieldCheck : MailCheck;

  return (
    <LinearGradient colors={getAuthBackground(role, isDark)} style={{ flex: 1 }}>
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View className="px-6 pt-4 pb-8 flex-1">
              <View className="flex-row items-center justify-between mb-8">
                <TouchableOpacity
                  onPress={() => router.back()}
                  className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 items-center justify-center"
                >
                  <ArrowLeft size={20} color={isDark ? "#ffffff" : "#0f172a"} />
                </TouchableOpacity>
              </View>

              {isSuccess ? (
                <View className="flex-1 items-center justify-center mt-20">
                  <LottieView
                    ref={lottieRef}
                    source={require('../../assets/lottie/success.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 150, height: 150, marginBottom: 16 }}
                  />
                  <Text className="font-lexend-bold text-3xl text-slate-900 dark:text-white mb-2 text-center">
                    {isDevice ? 'Device Verified!' : 'Verification Successful!'}
                  </Text>
                  <Text className="font-lexend text-base text-slate-500 dark:text-slate-400 text-center">
                    Signing you in...
                  </Text>
                </View>
              ) : (
                <View className="flex-1">
                  <View className="mb-8">
                    <View
                      style={{
                        width: 56, height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 20,
                        backgroundColor: isDark ? theme.deep + '99' : theme.soft,
                        borderColor: isDark ? theme.deep : theme.border,
                      }}
                    >
                      <HeaderIcon size={26} color={accent} />
                    </View>
                    <Text className="font-lexend-bold text-4xl text-slate-900 dark:text-white mb-2 tracking-tight">
                      {isDevice ? 'Verify This Device' : 'Verify Email'}
                    </Text>
                    <Text className="font-lexend text-base text-slate-500 dark:text-slate-400 leading-relaxed">
                      {isDevice
                        ? "We didn't recognise this device. For your security, enter the 6-digit code we sent to "
                        : "We've sent a 6-digit confirmation code to your email address at "}
                      <Text className="font-lexend-bold text-slate-800 dark:text-slate-200">{email}</Text>.
                    </Text>
                  </View>

                  {apiError && (
                    <View className="mb-6 p-4 rounded-xl bg-error-container dark:bg-error-container/20 border border-error/20">
                      <Text className="font-lexend text-error dark:text-error text-sm">{apiError}</Text>
                    </View>
                  )}

                  {canUseSchoolVerify && (
                    <View className="flex-row p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 mb-6">
                      <TouchableOpacity
                        onPress={() => setVerifyMethod('email')}
                        className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                          verifyMethod === 'email' ? 'bg-white dark:bg-slate-900' : ''
                        }`}
                      >
                        <Mail size={14} color={verifyMethod === 'email' ? accent : '#64748b'} />
                        <Text className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          Email Code
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setVerifyMethod('school')}
                        className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                          verifyMethod === 'school' ? 'bg-pink-600' : ''
                        }`}
                      >
                        <School size={14} color={verifyMethod === 'school' ? '#ffffff' : '#64748b'} />
                        <Text
                          className={`text-xs font-bold ${
                            verifyMethod === 'school'
                              ? 'text-white'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          School Verification
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {verifyMethod === 'school' && canUseSchoolVerify ? (
                    <SchoolVerificationWaitView
                      preAuthToken={preAuthToken}
                      schoolName={schoolName}
                      authContext="DEVICE"
                      onApprovedComplete={handleSchoolApprovedComplete}
                      onSwitchToEmailOtp={() => setVerifyMethod('email')}
                    />
                  ) : (
                  <View className="gap-6">
                    <View>
                      <Text className="font-lexend-medium text-sm text-slate-700 dark:text-slate-300 mb-3">
                        Verification Code
                      </Text>
                      <CodeInput value={code} onChange={onCodeChange} accent={accent} editable={!isLoading} />
                    </View>

                    <TouchableOpacity
                      onPress={() => handleVerify()}
                      disabled={code.length !== 6 || isLoading}
                      activeOpacity={0.85}
                      style={{ marginTop: 8, borderRadius: 16, overflow: 'hidden', opacity: code.length !== 6 || isLoading ? 0.5 : 1 }}
                    >
                      <LinearGradient
                        colors={[theme.accent, theme.deep]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{ height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 16 }}
                      >
                        <Text style={{ fontFamily: 'LexendBold', fontSize: 15, color: '#ffffff', textTransform: 'uppercase', letterSpacing: 2 }}>
                          {isLoading ? 'Verifying...' : isDevice ? 'Verify Device' : 'Verify Account'}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>

                    <View className="flex-row justify-center items-center">
                      <Text className="font-lexend text-slate-500 dark:text-slate-400 text-sm">Didn't receive the code? </Text>
                      <TouchableOpacity onPress={() => requestVerificationCode(true)} disabled={countdown > 0}>
                        <Text style={{ fontFamily: 'LexendBold', fontSize: 14, color: countdown > 0 ? '#94a3b8' : accent }}>
                          {countdown > 0 ? `Resend in ${countdown}s` : 'Resend Code'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity onPress={backToLogin} className="items-center py-2">
                      <Text className="font-lexend-bold text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">
                        Back to Login
                      </Text>
                    </TouchableOpacity>
                  </View>
                  )}
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
