/**
 * Forgot password, mirroring the web flow in frontend/src/app/(auth)/auth/forgot-password:
 *  1. email     → POST /auth/password/reset/request
 *  2. sent      → "Check your email" (open mail app, resend with 60s cooldown)
 *  3. reset     → paste the reset link (or token); validated with
 *                 GET /auth/password/reset/validate/:token, then
 *                 POST /auth/password/reset/complete
 *  4. done      → success, redirect to login after 5s
 * The reset email contains a web link, so the user pastes that link here.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Linking, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useColorScheme } from 'nativewind';
import LottieView from 'lottie-react-native';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, Link2, MailOpen, ClipboardPaste, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { apiClient } from '../../lib/api/client';
import { getUserRole } from '../../lib/auth/secure-store';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { getAuthBackground, getRoleTheme } from '@/lib/theme/roleTheme';
import { showErrorToast, showSuccessToast } from '@/lib/utils/toast';

type Step = 'email' | 'sent' | 'reset' | 'done';

// Same rules as the web (frontend/.../forgot-password/services/schemas.ts)
const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

function validateNewPassword(pw: string, confirm: string): string | null {
  if (!pw) return 'Password is required';
  if (pw.length < 6) return 'Password must be at least 6 characters';
  if (pw.length > 50) return 'Password must not exceed 50 characters';
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(pw))
    return 'Password must contain at least one lowercase letter, one uppercase letter, and one number';
  if (!confirm) return 'Please confirm your password';
  if (pw !== confirm) return 'Passwords must match';
  return null;
}

/** Accepts the full reset link from the email, or just the token. */
function extractToken(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/[?&]token=([^&#\s]+)/);
  return decodeURIComponent(match ? match[1] : trimmed);
}

const STRENGTH = [
  { label: 'Very Weak', color: '#ef4444' },
  { label: 'Weak', color: '#f87171' },
  { label: 'Fair', color: '#eab308' },
  { label: 'Good', color: '#3b82f6' },
  { label: 'Strong', color: '#22c55e' },
  { label: 'Very Strong', color: '#16a34a' },
];

function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 6) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const s = STRENGTH[Math.min(score, 5)];
  return (
    <View style={{ marginTop: -8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text className="font-lexend text-xs text-slate-500 dark:text-slate-400">Password strength:</Text>
        <Text style={{ fontFamily: 'LexendBold', fontSize: 12, color: s.color }}>{s.label}</Text>
      </View>
      <View className="bg-slate-200 dark:bg-slate-800" style={{ height: 6, borderRadius: 3, overflow: 'hidden' }}>
        <View style={{ width: `${(score / 5) * 100}%`, height: 6, borderRadius: 3, backgroundColor: s.color }} />
      </View>
    </View>
  );
}

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [role, setRole] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [tokenEmail, setTokenEmail] = useState<string | null>(null);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [redirectIn, setRedirectIn] = useState(5);

  const theme = getRoleTheme(role);
  const accent = isDark ? theme.light : theme.primary;

  useEffect(() => {
    getUserRole().then(setRole).catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Success: count down 5s then go to login (web: RedirectNotice)
  useEffect(() => {
    if (step !== 'done') return;
    if (redirectIn <= 0) {
      router.replace('/(auth)/login');
      return;
    }
    const t = setTimeout(() => setRedirectIn((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [step, redirectIn, router]);

  const goTo = (next: Step) => {
    setApiError(null);
    setStep(next);
  };

  const requestReset = async (isResend = false) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return setApiError('Email is required');
    if (!EMAIL_RE.test(normalized)) return setApiError('Please enter a valid email address');

    setIsLoading(true);
    setApiError(null);
    try {
      await apiClient.post('/auth/password/reset/request', { email: normalized });
      setEmail(normalized);
      setCooldown(60);
      if (isResend) showSuccessToast({ title: 'Reset link sent', message: `Check ${normalized} for a new link.` });
      goTo('sent');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Failed to send reset email. Please check the email address.';
      if (isResend) showErrorToast({ title: 'Could not resend', message });
      else setApiError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const openMailApp = () => {
    const url = Platform.OS === 'ios' ? 'message://' : 'mailto:';
    Linking.openURL(url).catch(() => Linking.openURL('mailto:').catch(() => {}));
  };

  const validateLink = async (value = link) => {
    const token = extractToken(value);
    setTokenValid(false);
    setTokenEmail(null);
    if (!token) return setApiError('Paste the reset link from your email.');

    setIsLoading(true);
    setApiError(null);
    try {
      const res = await apiClient.get(`/auth/password/reset/validate/${encodeURIComponent(token)}`);
      if (res.data?.success === false) throw { response: { data: res.data } };
      setTokenValid(true);
      setTokenEmail(res.data?.data?.email || null);
    } catch (error: any) {
      setApiError(error.response?.data?.message || 'This reset link is invalid or has expired. Please request a new one.');
    } finally {
      setIsLoading(false);
    }
  };

  const pasteLink = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) {
      setLink(text);
      validateLink(text);
    }
  };

  const resetPassword = async () => {
    const problem = validateNewPassword(newPassword, confirmPassword);
    if (problem) return setApiError(problem);

    setIsLoading(true);
    setApiError(null);
    try {
      await apiClient.post('/auth/password/reset/complete', {
        token: extractToken(link),
        newPassword,
        confirmPassword,
      });
      setRedirectIn(5);
      goTo('done');
    } catch (error: any) {
      setApiError(error.response?.data?.message || 'Failed to reset password. The link may be invalid or expired.');
    } finally {
      setIsLoading(false);
    }
  };

  const onBack = () => {
    if (step === 'reset') return goTo('sent');
    if (step === 'sent') return goTo('email');
    router.back();
  };

  const header: Record<Exclude<Step, 'done'>, { title: string; body: React.ReactNode; Icon: typeof Mail }> = {
    email: {
      title: 'Forgot Password?',
      body: "Enter the email associated with your account and we'll send you a reset link.",
      Icon: Lock,
    },
    sent: {
      title: 'Check Your Email',
      body: (
        <>
          We've sent a password reset link to{' '}
          <Text className="font-lexend-bold text-slate-800 dark:text-slate-200">{email}</Text>. Please check your inbox or spam folder.
        </>
      ),
      Icon: MailOpen,
    },
    reset: {
      title: 'Create New Password',
      body: 'Paste the reset link from your email, then choose a new password.',
      Icon: Link2,
    },
  };

  return (
    <LinearGradient colors={getAuthBackground(role, isDark)} style={{ flex: 1 }}>
      <SafeAreaView className="flex-1">
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          enableOnAndroid
          extraScrollHeight={20}
        >
          <View className="px-6 pt-4 pb-8 flex-1">
            {step === 'done' ? (
              <View className="flex-1 items-center justify-center mt-10">
                <LottieView source={require('../../assets/lottie/success.json')} autoPlay loop={false} style={{ width: 150, height: 150, marginBottom: 12 }} />
                <Text className="font-lexend-bold text-3xl text-slate-900 dark:text-white mb-2 text-center">Password Reset Successful!</Text>
                <Text className="font-lexend text-base text-slate-500 dark:text-slate-400 text-center mb-6">
                  Your password has been updated. You can now sign in with your new password.
                </Text>
                <Text className="font-lexend text-sm text-slate-500 dark:text-slate-400 mb-3">
                  Redirecting to login in {redirectIn} second{redirectIn !== 1 ? 's' : ''}...
                </Text>
                <View className="bg-slate-200 dark:bg-slate-800" style={{ width: '70%', height: 4, borderRadius: 2, overflow: 'hidden', marginBottom: 28 }}>
                  <View style={{ width: `${(redirectIn / 5) * 100}%`, height: 4, backgroundColor: accent }} />
                </View>
                <Button size="lg" className="self-stretch" onPress={() => router.replace('/(auth)/login')}>
                  Back to Login
                </Button>
              </View>
            ) : (
              <View className="flex-1">
                <TouchableOpacity onPress={onBack} className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 items-center justify-center mb-8">
                  <ArrowLeft size={20} color={isDark ? "#ffffff" : "#0f172a"} />
                </TouchableOpacity>

                <View className="mb-8">
                  {(() => {
                    const Icon = header[step].Icon;
                    return (
                      <View
                        style={{
                          width: 56, height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 20,
                          backgroundColor: isDark ? theme.deep + '99' : theme.soft,
                          borderColor: isDark ? theme.deep : theme.border,
                        }}
                      >
                        <Icon size={26} color={accent} />
                      </View>
                    );
                  })()}
                  <Text className="font-lexend-bold text-3xl text-slate-900 dark:text-white tracking-tight mb-2">{header[step].title}</Text>
                  <Text className="font-lexend text-base text-slate-500 dark:text-slate-400 leading-relaxed">{header[step].body}</Text>
                </View>

                {apiError && (
                  <View className="mb-6 p-4 rounded-xl bg-error-container dark:bg-error-container/20 border border-error/20 flex-row gap-3">
                    <AlertCircle size={18} color="#ef4444" />
                    <Text className="font-lexend text-error text-sm flex-1">{apiError}</Text>
                  </View>
                )}

                {step === 'email' && (
                  <View className="gap-6">
                    <Input
                      label="Email Address"
                      placeholder="example@email.com"
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        setApiError(null);
                      }}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      icon={Mail}
                    />
                    <Button size="lg" onPress={() => requestReset(false)} isLoading={isLoading} disabled={isLoading}>
                      Send Reset Link
                    </Button>
                    <TouchableOpacity onPress={() => router.replace('/(auth)/login')} className="items-center py-2">
                      <Text style={{ fontFamily: 'LexendBold', fontSize: 13, color: accent }}>Back to Login</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {step === 'sent' && (
                  <View className="gap-4">
                    <Button size="lg" onPress={openMailApp}>
                      Open Email App
                    </Button>
                    <Button size="lg" variant="outline" onPress={() => goTo('reset')}>
                      I Have the Reset Link
                    </Button>
                    <TouchableOpacity onPress={() => requestReset(true)} disabled={cooldown > 0 || isLoading} className="items-center py-2">
                      <Text style={{ fontFamily: 'LexendBold', fontSize: 13, color: cooldown > 0 || isLoading ? '#94a3b8' : accent }}>
                        {isLoading ? 'Sending...' : cooldown > 0 ? `Resend Link (${cooldown}s)` : 'Resend Link'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => router.replace('/(auth)/login')} className="items-center py-2">
                      <Text className="font-lexend-bold text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">Back to Login</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {step === 'reset' && (
                  <View className="gap-6">
                    <View>
                      <Input
                        label="Reset Link"
                        placeholder="Paste the link from your email"
                        value={link}
                        onChangeText={(t) => {
                          setLink(t);
                          setTokenValid(false);
                          setTokenEmail(null);
                          setApiError(null);
                        }}
                        onBlur={() => link.trim() && !tokenValid && validateLink()}
                        autoCapitalize="none"
                        autoCorrect={false}
                        icon={Link2}
                        rightIcon={ClipboardPaste}
                        onRightIconPress={pasteLink}
                      />
                      {tokenValid && (
                        <View className="flex-row items-center gap-2 mt-2 ml-1">
                          <CheckCircle2 size={14} color="#22c55e" />
                          <Text className="font-lexend text-xs text-slate-600 dark:text-slate-300">
                            {tokenEmail ? (
                              <>Resetting password for: <Text className="font-lexend-bold">{tokenEmail}</Text></>
                            ) : (
                              'Reset link verified'
                            )}
                          </Text>
                        </View>
                      )}
                    </View>

                    {tokenValid ? (
                      <>
                        <Input
                          label="New Password"
                          placeholder="••••••••••••"
                          secureTextEntry={!showPassword}
                          value={newPassword}
                          onChangeText={(t) => {
                            setNewPassword(t);
                            setApiError(null);
                          }}
                          icon={Lock}
                          rightIcon={showPassword ? EyeOff : Eye}
                          onRightIconPress={() => setShowPassword(!showPassword)}
                        />
                        <PasswordStrengthBar password={newPassword} />
                        <Input
                          label="Confirm New Password"
                          placeholder="••••••••••••"
                          secureTextEntry={!showPassword}
                          value={confirmPassword}
                          onChangeText={(t) => {
                            setConfirmPassword(t);
                            setApiError(null);
                          }}
                          icon={Lock}
                        />
                        <Button size="lg" onPress={resetPassword} isLoading={isLoading} disabled={isLoading}>
                          Reset Password
                        </Button>
                      </>
                    ) : (
                      <Button size="lg" onPress={() => validateLink()} isLoading={isLoading} disabled={isLoading || !link.trim()}>
                        Continue
                      </Button>
                    )}

                    <TouchableOpacity onPress={() => goTo('email')} className="items-center py-2">
                      <Text style={{ fontFamily: 'LexendBold', fontSize: 13, color: accent }}>Request a new link</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
