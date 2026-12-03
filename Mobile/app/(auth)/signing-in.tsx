/**
 * Role-themed "signing you in" screen shown after a successful login, 2FA or
 * verification. Mirrors the web's DashboardTransitionScreen: greeting, portal
 * badge, progress bar and cycling status steps for ~2.5s, plus the
 * "Welcome back" toast. Then routes to the dashboard, or to plan selection
 * for admins without a plan.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, BackHandler } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { ShieldCheck, BookOpen, GraduationCap, Users, Sparkles, Clock } from 'lucide-react-native';
import { getRoleTheme, toAppRole, type AppRole } from '@/lib/theme/roleTheme';
import { showSuccessToast } from '@/lib/utils/toast';

const TRANSITION_MS = 2500;

const META: Record<AppRole, { Icon: typeof ShieldCheck; greeting: string; subtitle: string; steps: string[] }> = {
  admin: {
    Icon: ShieldCheck,
    greeting: 'Welcome back, Administrator',
    subtitle: 'Loading your management console...',
    steps: ['Verifying admin credentials...', 'Loading school data...', 'Preparing management console...', 'Almost there...'],
  },
  teacher: {
    Icon: BookOpen,
    greeting: 'Welcome back, Teacher',
    subtitle: 'Preparing your classroom workspace...',
    steps: ['Verifying teacher credentials...', 'Syncing class records...', 'Loading student data...', 'Almost there...'],
  },
  student: {
    Icon: GraduationCap,
    greeting: 'Welcome back, Student',
    subtitle: 'Loading your learning dashboard...',
    steps: ['Verifying student credentials...', 'Fetching your assignments...', 'Loading exam results...', 'Almost there...'],
  },
  parent: {
    Icon: Users,
    greeting: 'Welcome back',
    subtitle: "Fetching your child's progress...",
    steps: ['Verifying your account...', 'Fetching ward information...', 'Loading progress reports...', 'Almost there...'],
  },
};

export default function SigningInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    role?: string;
    name?: string;
    needsPlan?: string;
    examDayTitle?: string;
    examDayWindow?: string;
    examDayClass?: string;
  }>();
  const role = toAppRole(params.role) ?? 'student';
  const theme = getRoleTheme(role);
  const meta = META[role];
  const name = params.name && params.name !== 'User' ? params.name : '';
  const needsPlan = params.needsPlan === '1';
  const hasExamDay = Boolean(params.examDayTitle);
  const activeSteps = hasExamDay
    ? [
      'Exam Day active — verification bypassed...',
      'Verifying student credentials...',
      'Preparing your exam portal...',
      'Almost there...',
    ]
    : meta.steps;

  const [progress, setProgress] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const navigated = useRef(false);

  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }], opacity: 2 - pulse.value }));

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1.35, { duration: 1400, easing: Easing.out(Easing.ease) }), -1, false);

    showSuccessToast({ title: name ? `Welcome back, ${name}!` : 'Welcome back!' });

    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        const inc = prev < 60 ? 3.5 : prev < 85 ? 1.5 : 0.4;
        return Math.min(100, prev + inc);
      });
    }, 40);
    const stepTimer = setInterval(() => setStepIdx((i) => Math.min(i + 1, activeSteps.length - 1)), 600);
    const done = setTimeout(() => {
      if (navigated.current) return;
      navigated.current = true;
      router.replace(needsPlan ? '/(auth)/select-plan' : '/');
    }, TRANSITION_MS);

    // Block hardware back while transitioning
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);

    return () => {
      clearInterval(progressTimer);
      clearInterval(stepTimer);
      clearTimeout(done);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Icon = meta.Icon;

  return (
    <View style={styles.root}>
      {/* Ambient glow */}
      <View style={[styles.glow, { backgroundColor: theme.primary }]} />

      <Animated.View entering={FadeIn.duration(400)} style={styles.center}>
        <View style={styles.iconWrap}>
          <Animated.View style={[styles.ring, { borderColor: theme.accent }, pulseStyle]} />
          <LinearGradient colors={[theme.primary, theme.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconTile}>
            <Icon size={36} color="#ffffff" />
          </LinearGradient>
        </View>

        <Animated.Text entering={FadeInDown.delay(120).duration(400)} style={styles.greeting}>
          {name ? `Welcome back, ${name}!` : meta.greeting}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(200).duration(400)} style={styles.subtitle}>
          {meta.subtitle}
        </Animated.Text>

        <Animated.View
          entering={FadeInDown.delay(280).duration(400)}
          style={styles.badgeRow}
        >
          <View
            style={[styles.badge, { borderColor: theme.accent + '55', backgroundColor: theme.accent + '1f' }]}
          >
            <Text style={[styles.badgeText, { color: theme.light }]}>{theme.label} Portal</Text>
          </View>
          {hasExamDay && (
            <View style={styles.examDayBadge}>
              <Sparkles size={12} color="#6ee7b7" />
              <Text style={styles.examDayBadgeText}>Exam Day Active</Text>
            </View>
          )}
        </Animated.View>

        {hasExamDay && (
          <Animated.View entering={FadeInDown.delay(320).duration(400)} style={styles.examDayCard}>
            <Text style={styles.examDayTitle} numberOfLines={1}>
              {params.examDayTitle}
            </Text>
            <View style={styles.examDayMetaRow}>
              <Clock size={12} color="#6ee7b7" />
              <Text style={styles.examDayMetaText}>
                {params.examDayWindow}
                {params.examDayClass ? ` • ${params.examDayClass}` : ''}
              </Text>
            </View>
            <Text style={styles.examDaySub}>
              Device verification bypassed for this exam period
            </Text>
          </Animated.View>
        )}

        <View style={styles.track}>
          <View style={[styles.bar, { width: `${progress}%`, backgroundColor: theme.accent, boxShadow: `0 0 10px ${theme.accent}66` }]} />
        </View>
        <Animated.Text key={stepIdx} entering={FadeIn.duration(250)} style={styles.step}>
          {activeSteps[stepIdx]}
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020617', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  glow: { position: 'absolute', width: 420, height: 420, borderRadius: 210, opacity: 0.18, filter: [{ blur: 80 }] },
  center: { alignItems: 'center', paddingHorizontal: 32, width: '100%' },
  iconWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  ring: { position: 'absolute', width: 88, height: 88, borderRadius: 28, borderWidth: 2 },
  iconTile: { width: 80, height: 80, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  greeting: { fontFamily: 'LexendBlack', fontSize: 24, color: '#ffffff', textAlign: 'center', letterSpacing: -0.5, marginBottom: 8 },
  subtitle: { fontFamily: 'Lexend', fontSize: 14, color: '#94a3b8', textAlign: 'center', marginBottom: 18 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 20 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { fontFamily: 'LexendBlack', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' },
  examDayBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.45)', backgroundColor: 'rgba(16, 185, 129, 0.2)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  examDayBadgeText: { fontFamily: 'LexendBlack', fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: '#6ee7b7' },
  examDayCard: { width: '90%', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.35)', backgroundColor: 'rgba(6, 78, 59, 0.45)', paddingHorizontal: 14, paddingVertical: 10, marginBottom: 20, gap: 4 },
  examDayTitle: { fontFamily: 'LexendBold', fontSize: 13, color: '#a7f3d0' },
  examDayMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  examDayMetaText: { fontFamily: 'Lexend', fontSize: 11, color: '#6ee7b7' },
  examDaySub: { fontFamily: 'Lexend', fontSize: 10, color: '#94a3b8' },
  track: { width: '80%', height: 4, borderRadius: 2, backgroundColor: '#1e293b', overflow: 'hidden', marginBottom: 14 },
  bar: { height: 4, borderRadius: 2 },
  step: { fontFamily: 'Lexend', fontSize: 12, color: '#64748b' },
});
