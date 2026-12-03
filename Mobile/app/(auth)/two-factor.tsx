/**
 * Two-factor sign-in, mirroring the web's TwoFactorForm:
 *  - Authenticator app code (default)
 *  - "Use email instead": sends a code by email, with a 60s resend cooldown
 * Both submit to POST /auth/login/2fa with the tempToken from /auth/login.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useColorScheme } from 'nativewind';
import { Smartphone, Mail, ArrowLeft, ArrowRight, School } from 'lucide-react-native';
import { apiClient } from '@/lib/api/client';
import { CodeInput } from '@/components/auth/CodeInput';
import { SchoolVerificationWaitView } from '@/components/auth/SchoolVerificationWaitView';
import type { CompleteSchoolVerificationResponse } from '@/lib/api/services/deviceVerificationService';
import { completeSignIn, displayName, readAuthPayload } from '@/lib/auth/session';
import { getAuthBackground, getRoleTheme, toAppRole } from '@/lib/theme/roleTheme';
import { showErrorToast, showSuccessToast } from '@/lib/utils/toast';

type Method = 'app' | 'email' | 'school';

export default function TwoFactorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    tempToken?: string;
    role?: string;
    email?: string;
    schoolVerify?: string;
    schoolName?: string;
  }>();
  const tempToken = params.tempToken ?? '';
  const role = toAppRole(params.role) ?? 'student';
  const canUseSchoolVerify =
    role === 'student' && Boolean(tempToken) && params.schoolVerify === 'true';
  const schoolName = params.schoolName || undefined;
  const theme = getRoleTheme(role);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const accent = isDark ? theme.light : theme.primary;

  const [method, setMethod] = useState<Method>('app');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sending, setSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const emailSent = useRef(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const sendEmailCode = async () => {
    if (!tempToken || sending || countdown > 0) return;
    setSending(true);
    try {
      await apiClient.post('/auth/login/2fa/email', { tempToken });
      emailSent.current = true;
      setCountdown(60);
      showSuccessToast({ title: 'Verification email sent', message: 'Check your inbox for the 6-digit code.' });
    } catch (e: any) {
      showErrorToast({ title: 'Failed to send email', message: e?.response?.data?.message });
    } finally {
      setSending(false);
    }
  };

  const switchMethod = (next: Method) => {
    setMethod(next);
    setCode('');
    if (next === 'email' && !emailSent.current) sendEmailCode();
  };

  const verify = async (value = code) => {
    if (value.length !== 6 || submitting || !tempToken) return;
    setSubmitting(true);
    try {
      const res = await apiClient.post('/auth/login/2fa', { tempToken, code: value });
      const payload = readAuthPayload(res.data);
      if (!payload.accessToken) throw new Error('No access token returned.');
      await completeSignIn({
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        role: payload.user?.role || payload.userRole || role,
        name: displayName(payload.user, params.email),
      });
    } catch (e: any) {
      setCode('');
      showErrorToast({ title: 'Verification failed', message: e?.response?.data?.message || 'Invalid 2FA code' });
    } finally {
      setSubmitting(false);
    }
  };

  // Auto-submit once six digits are entered, like the web OTP input
  const onCodeChange = (value: string) => {
    setCode(value);
    if (value.length === 6) verify(value);
  };

  const handleSchool2FAApproved = async (
    res: CompleteSchoolVerificationResponse
  ) => {
    const resData = res.data;
    if (!resData?.accessToken) {
      router.replace('/(auth)/login');
      return;
    }
    await completeSignIn({
      accessToken: resData.accessToken,
      refreshToken: resData.refreshToken,
      role: resData.userRole || 'STUDENT',
      name: displayName(resData.user, params.email),
    });
  };

  const backToLogin = () => router.replace('/(auth)/login');

  const isApp = method === 'app';
  const Icon = isApp ? Smartphone : Mail;

  if (!tempToken) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.missing}>Your sign-in session expired. Please log in again.</Text>
        <Pressable onPress={backToLogin} style={[styles.primaryBtn, { backgroundColor: theme.primary, alignSelf: 'stretch' }]}>
          <Text style={styles.primaryText}>Back to login</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <LinearGradient colors={getAuthBackground(role, isDark)} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" enableOnAndroid>
          <Pressable onPress={backToLogin} className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 items-center justify-center mb-8">
            <ArrowLeft size={20} color={isDark ? "#ffffff" : "#0f172a"} />
          </Pressable>

          {method === 'school' && canUseSchoolVerify ? (
            <Animated.View key="school" entering={FadeIn.duration(250)}>
              <SchoolVerificationWaitView
                preAuthToken={tempToken}
                schoolName={schoolName}
                authContext="TWO_FACTOR"
                onApprovedComplete={handleSchool2FAApproved}
                onSwitchToEmailOtp={() => switchMethod('email')}
              />
              <Pressable onPress={() => switchMethod('app')} style={[styles.linkRow, { marginTop: 12 }]}>
                <Text style={[styles.switchText, { color: accent }]}>
                  Use Authenticator App Instead
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
          <Animated.View key={method} entering={FadeIn.duration(250)}>
            <View style={[styles.iconTile, { backgroundColor: isDark ? theme.deep + '99' : theme.soft, borderColor: isDark ? theme.deep : theme.border }]}>
              <Icon size={26} color={accent} />
            </View>

            <Text className="text-slate-900 dark:text-white" style={styles.title}>
              {isApp ? 'Authenticator App' : 'Email Verification'}
            </Text>
            <Text className="text-slate-500 dark:text-slate-400" style={styles.subtitle}>
              {isApp
                ? 'Enter the 6-digit code from your authenticator app'
                : params.email
                  ? `Enter the 6-digit code we sent to ${params.email}`
                  : 'Receive a 6-digit code in your email'}
            </Text>

            <CodeInput value={code} onChange={onCodeChange} accent={accent} editable={!submitting} />

            <Pressable
              onPress={() => verify()}
              disabled={code.length !== 6 || submitting}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.primary, opacity: code.length !== 6 || submitting ? 0.5 : pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={styles.primaryText}>{submitting ? 'Verifying...' : 'Verify & Sign In'}</Text>
              {submitting ? <ActivityIndicator color="#fff" /> : <ArrowRight size={18} color="#fff" />}
            </Pressable>

            {!isApp && (
              <Pressable onPress={sendEmailCode} disabled={countdown > 0 || sending} style={styles.linkRow}>
                <Text className="text-slate-500 dark:text-slate-400" style={styles.linkText}>
                  {countdown > 0 ? (
                    <>Next code allowed in <Text style={{ fontFamily: 'LexendBold' }}>{countdown}s</Text></>
                  ) : (
                    <Text style={{ color: accent, fontFamily: 'LexendBold' }}>
                      {sending ? 'Sending...' : "Didn't receive a code? Resend"}
                    </Text>
                  )}
                </Text>
              </Pressable>
            )}

            <Pressable onPress={() => switchMethod(isApp ? 'email' : 'app')} style={styles.linkRow}>
              <Text style={[styles.switchText, { color: accent }]}>
                {isApp ? 'Use Email Instead' : 'Use Authenticator App Instead'}
              </Text>
            </Pressable>

            {canUseSchoolVerify && (
              <Pressable
                onPress={() => switchMethod('school')}
                style={[
                  styles.linkRow,
                  { flexDirection: 'row', justifyContent: 'center', gap: 6 },
                ]}
              >
                <School size={15} color="#db2777" />
                <Text style={[styles.switchText, { color: '#db2777' }]}>
                  Use School Verification Instead
                </Text>
              </Pressable>
            )}

            <Pressable onPress={backToLogin} style={styles.linkRow}>
              <Text className="text-slate-500 dark:text-slate-400" style={styles.cancelText}>
                Cancel & Back to Login
              </Text>
            </Pressable>
          </Animated.View>
          )}
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  missing: { fontFamily: 'Lexend', fontSize: 15, color: '#64748b', textAlign: 'center' },
  iconTile: { width: 56, height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  title: { fontFamily: 'LexendBlack', fontSize: 30, letterSpacing: -0.8, marginBottom: 8 },
  subtitle: { fontFamily: 'Lexend', fontSize: 15, lineHeight: 22, marginBottom: 28 },
  primaryBtn: { height: 56, borderRadius: 16, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 },
  primaryText: { fontFamily: 'LexendBlack', fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#ffffff' },
  linkRow: { alignItems: 'center', paddingVertical: 10 },
  linkText: { fontFamily: 'Lexend', fontSize: 13 },
  switchText: { fontFamily: 'LexendBold', fontSize: 13, letterSpacing: 0.3 },
  cancelText: { fontFamily: 'LexendBold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.5 },
});
