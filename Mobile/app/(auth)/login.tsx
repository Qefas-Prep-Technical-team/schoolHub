import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getUserRole, getAccessToken, setUserRole } from '../../lib/auth/secure-store';
import { apiClient } from '../../lib/api/client';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, AlertTriangle, ShieldAlert, X, ArrowRight } from 'lucide-react-native';
import { useForm, Controller } from 'react-hook-form';
import { showErrorToast } from '@/lib/utils/toast';
import { LoadingOverlay } from '../../components/ui/loading-overlay';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { LinearGradient } from 'expo-linear-gradient';
import { useColorScheme } from 'nativewind';
import { completeSignIn, displayName, readAuthPayload } from '@/lib/auth/session';
import { getRoleTheme, toAppRole, type AppRole } from '@/lib/theme/roleTheme';
import { requestDeviceLocationPermission } from '@/lib/utils/deviceLocation';
import { LegalDocumentModal, type LegalDocumentKind } from '@/components/legal/LegalDocumentModal';
import { SocialAuthRow } from '@/components/auth/SocialAuthRow';

const illustrationConfig: Record<string, any> = {
  student: require('../../assets/login/student.png'),
  teacher: require('../../assets/login/teacher.png'),
  parent: require('../../assets/login/parent.png'),
  admin: require('../../assets/login/admin.png'),
};

// Same rules as the web login (frontend/src/app/(auth)/login/services/auth-schema.ts)
const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be less than 72 characters')
    .regex(/^\S+$/, 'Password must not contain spaces'),
});

type WrongPortal = { message: string; detectedRole: string; targetRole: AppRole | null };

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const [role, setRole] = useState<string>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [wrongPortal, setWrongPortal] = useState<WrongPortal | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocumentKind | null>(null);
  const params = useLocalSearchParams<{ session?: string }>();
  const [sessionExpired, setSessionExpired] = useState(params.session === 'expired');
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    async function loadRole() {
      const storedRole = await getUserRole();
      if (storedRole) {
        setRole(storedRole);
      }
      
      const token = await getAccessToken();
      if (token && storedRole) {
        // Navigate after a tiny delay so Expo Router is fully mounted
        setTimeout(() => {
          try {
            router.replace('/');
          } catch (e) {
            console.warn('Navigation not ready:', e);
          }
        }, 100);
      }
    }
    loadRole();
  }, []);

  const { control, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  type LoginOutcome = 'signed-in' | '2fa' | 'failed';

  const attemptLogin = async (data: LoginFormData): Promise<LoginOutcome> => {
    const response = await apiClient.post('/auth/login', {
      email: data.email,
      password: data.password,
      userType: role.toUpperCase(),
    });
    const payload = readAuthPayload(response.data);

    // 2FA enabled: continue on the code screen (web: TwoFactorForm)
    if (payload.require2FA && payload.tempToken) {
      const rawData = response.data as {
        allowSchoolDeviceVerification?: boolean;
        schoolName?: string;
        data?: { allowSchoolDeviceVerification?: boolean; schoolName?: string };
      };
      const allowSchool = Boolean(
        rawData?.allowSchoolDeviceVerification ??
          rawData?.data?.allowSchoolDeviceVerification
      );
      const schoolName = rawData?.schoolName || rawData?.data?.schoolName || '';
      router.push({
        pathname: '/(auth)/two-factor',
        params: {
          tempToken: payload.tempToken,
          role,
          email: data.email,
          schoolVerify: allowSchool ? 'true' : 'false',
          schoolName,
        },
      });
      return '2fa';
    }

    if (!payload.accessToken) {
      showErrorToast({ title: 'Login Failed', message: 'Invalid credentials or no token received.' });
      return 'failed';
    }

    const actualRole = payload.userRole || role;
    await completeSignIn({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      role: actualRole,
      name: displayName(payload.user, data.email),
      // Same rule as the web: admins without a plan go to plan selection
      needsPlan: toAppRole(actualRole) === 'admin' && !payload.user?.plan,
      examDay: payload.examDay,
    });
    return 'signed-in';
  };

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setWrongPortal(null);
    setSessionExpired(false);

    // Ask for location before signing in, like the web (never blocks login)
    await requestDeviceLocationPermission();

    try {
      try {
        await attemptLogin(data);
      } catch (firstError: any) {
        // Network error (no response): retry once after a brief delay
        if (!firstError.response && firstError.request) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          await attemptLogin(data);
        } else {
          throw firstError;
        }
      }
    } catch (error: any) {
      const responseData = error.response?.data || {};
      const errorMessage: string = error.response
        ? responseData.message || 'Login failed'
        : error.request
          ? 'Network error — could not reach the server. Please check your connection and try again.'
          : error.message || 'An unexpected error occurred.';

      // Unverified email / unrecognised device → verification screen
      if (
        error.response?.status === 403 &&
        (responseData.requiresVerification || /verif/i.test(errorMessage))
      ) {
        const preAuthToken = responseData.preAuthToken || '';
        router.push({
          pathname: '/(auth)/verification',
          params: {
            email: data.email,
            userType: role.toUpperCase(),
            requestCode: 'true',
            reason: preAuthToken ? 'device' : 'email',
            preAuthToken,
            schoolVerify: responseData.allowSchoolDeviceVerification ? 'true' : 'false',
            schoolName: responseData.schoolName || '',
          },
        });
        return;
      }

      // Signed in through the wrong portal → show the switch-portal alert
      if (responseData.code === 'WRONG_PORTAL' || /correct portal/i.test(errorMessage)) {
        setWrongPortal({
          message: errorMessage,
          detectedRole: responseData.detectedRole || '',
          targetRole: toAppRole(responseData.detectedRole),
        });
      }

      showErrorToast({ title: 'Login Failed', message: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  const switchToPortal = async (target: AppRole) => {
    await setUserRole(target);
    setRole(target);
    setWrongPortal(null);
  };


  const getRoleTitle = () => {
    switch (role) {
      case 'student': return 'Student Portal';
      case 'teacher': return 'Teacher Portal';
      case 'parent': return 'Parent Portal';
      case 'admin': return 'Admin Portal';
      default: return 'Login';
    }
  };

  const getGradientColors = (): readonly [string, string, ...string[]] => {
    if (isDark) {
      switch (role) {
        case 'student': return ['#831843', '#020617']; // pink-900 to slate-950
        case 'teacher': return ['#064e3b', '#020617']; // emerald-900 to slate-950
        case 'parent': return ['#7c2d12', '#020617']; // orange-900 to slate-950
        case 'admin': return ['#1e3a8a', '#020617']; // blue-900 to slate-950
        default: return ['#0f172a', '#020617'];
      }
    } else {
      switch (role) {
        case 'student': return ['#fbcfe8', '#fdf2f8', '#ffffff']; // pink
        case 'teacher': return ['#a7f3d0', '#f0fdf4', '#ffffff']; // emerald
        case 'parent': return ['#fed7aa', '#fff7ed', '#ffffff']; // orange
        case 'admin': return ['#bae6fd', '#f0f9ff', '#ffffff']; // blue
        default: return ['#bae6fd', '#f0f9ff', '#ffffff'];
      }
    }
  };

  // Per-role button gradient: always vibrant regardless of light/dark mode
  const getRoleButtonColors = (): readonly [string, string] => {
    switch (role) {
      case 'student': return ['#ec4899', '#9d174d']; // pink
      case 'teacher': return ['#10b981', '#065f46']; // emerald
      case 'parent':  return ['#f97316', '#9a3412']; // orange
      case 'admin':   return ['#3b82f6', '#1e3a8a']; // blue
      default:        return ['#3b82f6', '#1e3a8a'];
    }
  };

  // Matching accent for links, forgot password etc.
  const getRoleLinkColor = (): string => {
    switch (role) {
      case 'student': return '#db2777';
      case 'teacher': return '#059669';
      case 'parent':  return '#ea580c';
      case 'admin':   return '#2563eb';
      default:        return '#2563eb';
    }
  };

  return (
    <LinearGradient
      colors={getGradientColors()}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">

        <KeyboardAwareScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          enableOnAndroid={true}
          extraScrollHeight={20}
        >
          <View className="px-6 pt-4 pb-8">
            <View className="flex-row items-center justify-between mb-8">
              <TouchableOpacity
                onPress={() => router.back()}
                className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 items-center justify-center"
              >
                <ArrowLeft size={20} color={isDark ? "#ffffff" : "#0f172a"} />
              </TouchableOpacity>
            </View>

            <View className="mb-4">
              <Text className="font-lexend-bold text-4xl text-slate-900 dark:text-white mb-2 tracking-tight">
                {getRoleTitle()}
              </Text>
              <Text className="font-lexend text-base text-slate-500 dark:text-slate-400">
                Welcome back. Log in to access your dashboard.
              </Text>
            </View>

            <View className="items-center mb-8 mt-2">
              <Image
                source={illustrationConfig[role] || illustrationConfig.student}
                className="w-64 h-64"
                resizeMode="contain"
              />
            </View>



            {sessionExpired && (
              <View
                style={{
                  flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16, marginBottom: 20, borderWidth: 1,
                  backgroundColor: isDark ? 'rgba(120,53,15,0.25)' : '#fffbeb',
                  borderColor: isDark ? 'rgba(180,83,9,0.5)' : '#fde68a',
                }}
              >
                <ShieldAlert size={20} color="#f59e0b" style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: 'LexendBold', fontSize: 14, color: isDark ? '#fcd34d' : '#92400e', marginBottom: 2 }}>
                    Your session has expired
                  </Text>
                  <Text style={{ fontFamily: 'Lexend', fontSize: 13, lineHeight: 19, color: isDark ? '#fcd34d' : '#92400e', opacity: 0.85 }}>
                    For your security, you were signed out after a period of inactivity. Please sign in again to continue.
                  </Text>
                </View>
              </View>
            )}

            {wrongPortal && (
              <View
                style={{
                  padding: 16, borderRadius: 16, marginBottom: 20, borderWidth: 1,
                  backgroundColor: isDark ? 'rgba(120,53,15,0.25)' : '#fffbeb',
                  borderColor: isDark ? 'rgba(180,83,9,0.6)' : '#fcd34d',
                }}
              >
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,158,11,0.15)' }}>
                    <AlertTriangle size={20} color="#f59e0b" />
                  </View>
                  <View style={{ flex: 1, paddingRight: 20 }}>
                    <Text style={{ fontFamily: 'LexendBlack', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: isDark ? '#fcd34d' : '#92400e', marginBottom: 4 }}>
                      Wrong Portal Detected
                    </Text>
                    <Text style={{ fontFamily: 'Lexend', fontSize: 13, lineHeight: 19, color: isDark ? '#e2e8f0' : '#334155' }}>
                      {wrongPortal.detectedRole ? (
                        <>
                          This account is registered as a{' '}
                          <Text style={{ fontFamily: 'LexendBold' }}>{wrongPortal.detectedRole}</Text>, but you are attempting to log in
                          from the <Text style={{ fontFamily: 'LexendBold' }}>{getRoleTitle()}</Text>.
                        </>
                      ) : (
                        wrongPortal.message
                      )}
                    </Text>
                    {wrongPortal.targetRole && (
                      <TouchableOpacity
                        onPress={() => switchToPortal(wrongPortal.targetRole!)}
                        activeOpacity={0.85}
                        style={{
                          flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 12,
                          paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
                          backgroundColor: getRoleTheme(wrongPortal.targetRole).primary,
                        }}
                      >
                        <Text style={{ fontFamily: 'LexendBold', fontSize: 13, color: '#ffffff' }}>
                          Go to {getRoleTheme(wrongPortal.targetRole).portalName}
                        </Text>
                        <ArrowRight size={14} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <TouchableOpacity onPress={() => setWrongPortal(null)} hitSlop={10} style={{ position: 'absolute', top: 12, right: 12 }}>
                  <X size={16} color={isDark ? '#94a3b8' : '#64748b'} />
                </TouchableOpacity>
              </View>
            )}

            <View className="gap-6">
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Email Address"
                    placeholder="name@school.edu"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    icon={Mail}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Password"
                    placeholder="••••••••••••"
                    secureTextEntry={!showPassword}
                    icon={Lock}
                    rightIcon={showPassword ? EyeOff : Eye}
                    onRightIconPress={() => setShowPassword(!showPassword)}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.password?.message}
                  />
                )}
              />

              <View className="flex-row justify-end mt-[-10px]">
                <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')}>
                  <Text style={{ fontFamily: 'LexendBold', fontSize: 12, color: getRoleLinkColor(), textTransform: 'uppercase', letterSpacing: 2 }}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => handleSubmit(onSubmit)()}
                disabled={isLoading}
                activeOpacity={0.85}
                style={{ marginTop: 16, borderRadius: 16, overflow: 'hidden', opacity: isLoading ? 0.7 : 1 }}
              >
                <LinearGradient
                  colors={getRoleButtonColors()}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ height: 56, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', paddingHorizontal: 32, borderRadius: 16 }}
                >
                  {isLoading
                    ? <ActivityIndicator color="#ffffff" style={{ marginRight: 8 }} />
                    : null
                  }
                  <Text style={{ fontFamily: 'LexendBold', fontSize: 15, color: '#ffffff', textTransform: 'uppercase', letterSpacing: 2 }}>
                    Sign In
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <SocialAuthRow
                role={toAppRole(role) ?? 'student'}
                onWrongPortal={(info) =>
                  setWrongPortal({ message: info.message, detectedRole: info.detectedRole, targetRole: toAppRole(info.detectedRole) })
                }
              />

              <Text style={{ fontFamily: 'Lexend', fontSize: 12, lineHeight: 18, textAlign: 'center', color: isDark ? '#94a3b8' : '#64748b' }}>
                By signing in, you agree to our{' '}
                <Text onPress={() => setLegalDoc('terms')} style={{ fontFamily: 'LexendBold', color: getRoleLinkColor(), textDecorationLine: 'underline' }}>
                  Terms of Service
                </Text>{' '}
                and{' '}
                <Text onPress={() => setLegalDoc('privacy')} style={{ fontFamily: 'LexendBold', color: getRoleLinkColor(), textDecorationLine: 'underline' }}>
                  Privacy Policy
                </Text>
                .
              </Text>
            </View>
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
      <LegalDocumentModal document={legalDoc} onClose={() => setLegalDoc(null)} />
    </LinearGradient>
  );
}
