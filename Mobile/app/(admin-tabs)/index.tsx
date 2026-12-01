import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, RefreshControl, Text, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Search, WifiOff } from 'lucide-react-native';

import { runAfterInteractions } from '@/lib/utils/afterInteractions';
import {
  useActiveSchoolId,
  useAiInsightsAccess,
  useMySchoolStats,
  useMyPerformanceAnalysis,
  useSchoolProfile,
  useSchoolSettings,
  useSessions,
  useWeeklyAttendance,
} from '@/lib/api/hooks/useSchool';
import { useUnreadCount } from '@/lib/api/hooks/useNotifications';
import { useAuthUser } from '@/lib/api/hooks/useAuth';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNetwork } from '@/hooks/use-network';
import {
  pickActiveSession,
  resolveCurrentSession,
  resolveCurrentTerm,
  timeOfDayGreeting,
} from '@/lib/utils/academicTerm';

import { palette, softShadow, ACCENT, TYPE, FONT } from '@/components/admin-dashboard/home/DashboardCard';
import { AdminHeroCard } from '@/components/admin-dashboard/home/AdminHeroCard';
import { AdminActionRow } from '@/components/admin-dashboard/home/AdminActionRow';
import { AdminMiniStats } from '@/components/admin-dashboard/home/AdminMiniStats';
import { AdminAttendanceWeek } from '@/components/admin-dashboard/home/AdminAttendanceWeek';
import { AdminSubjectList } from '@/components/admin-dashboard/home/AdminSubjectList';
import { AdminRecentActivity } from '@/components/admin-dashboard/home/AdminRecentActivity';
import { AdminWeeklyReportSheet } from '@/components/admin-dashboard/home/AdminWeeklyReportSheet';
import { SchoolPerformance } from '@/components/admin-dashboard/SchoolPerformance';
import { ExamStatus } from '@/components/admin-dashboard/ExamStatus';
import { StaffInsights } from '@/components/admin-dashboard/StaffInsights';
import { UsageLimitsCard } from '@/components/admin-dashboard/UsageLimitsCard';

const AVATAR_FALLBACK =
  'https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Smilies/Nerd%20Face.png';

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Admin home — data parity with the web admin dashboard, laid out with the mobile design
 * system (components/admin-dashboard/home/DashboardCard.tsx):
 *
 *   greeting → hero (students · attendance · average) → 4 quick actions → mini stats
 *   → attendance week → performance overview → subjects → exams → staff → activity → plan
 */
export default function AdminHomeScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);
  const { isConnected } = useNetwork();
  const queryClient = useQueryClient();

  const { data: user } = useAuthUser();
  const schoolId = useActiveSchoolId();

  const { data: stats, isLoading: isStatsLoading, refetch: refetchStats } = useMySchoolStats();
  const { data: hasPerformanceAccess } = useAiInsightsAccess(); // web gates AI analysis the same way
  const { data: analysisData, isLoading: isAnalysisLoading, refetch: refetchAnalysis } = useMyPerformanceAnalysis();
  const analysis = (analysisData as any)?.data || analysisData;
  const { data: week } = useWeeklyAttendance();
  const { data: schoolProfile } = useSchoolProfile(schoolId);
  const { data: settings } = useSchoolSettings(schoolId);
  const { data: sessions } = useSessions(schoolId);
  const { data: unread } = useUnreadCount();
  const unreadCount = Number((unread as any)?.count ?? (unread as any)?.data?.count ?? 0) || 0;

  const [refreshing, setRefreshing] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  // Keep the greeting / term current if the app stays open
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const firstName = user?.name?.split(' ')[0] || 'Admin';
  const schoolName = schoolProfile?.name || (user as any)?.tenant?.name || 'Your School';
  const { currentTerm, currentSession } = useMemo(() => {
    const session = pickActiveSession(sessions, settings, schoolProfile);
    return {
      currentTerm: resolveCurrentTerm(session, settings, now),
      currentSession: resolveCurrentSession(session, settings, now),
    };
  }, [sessions, settings, schoolProfile, now]);

  const todayBucket = week?.days.find((d) => d.fullDate === localIso(now));
  const attendanceToday = todayBucket && todayBucket.total > 0 ? todayBucket.rate : null;
  const schoolAverage =
    hasPerformanceAccess && Number(analysis?.totalAssessments) > 0 ? Number(analysis?.averageScore) : null;

  const refreshAll = useCallback(async () => {
    await Promise.all([
      refetchStats(),
      hasPerformanceAccess ? refetchAnalysis() : Promise.resolve(),
      queryClient.invalidateQueries({ queryKey: ['feature-access'] }),
      queryClient.invalidateQueries({ queryKey: ['attendanceOverview'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      queryClient.invalidateQueries({ queryKey: ['myDashboardSummary'] }),
      queryClient.invalidateQueries({ queryKey: ['exams'] }),
    ]);
  }, [refetchStats, refetchAnalysis, queryClient, hasPerformanceAccess]);

  const onRefresh = useCallback(async () => {
    if (!isConnected) return;
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  }, [isConnected, refreshAll]);

  // Refresh the headline numbers when returning to the tab, after the transition settles
  useFocusEffect(
    useCallback(() => {
      if (!isConnected) return;
      return runAfterInteractions(() => {
        refetchStats();
        if (hasPerformanceAccess) refetchAnalysis();
      });
    }, [refetchStats, refetchAnalysis, isConnected, hasPerformanceAccess])
  );

  return (
    <View style={[styles.root, { backgroundColor: c.screen }]}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} enabled={isConnected !== false} tintColor={ACCENT} />
          }
        >
          {/* ─── Greeting ─────────────────────────────────────────────── */}
          <View style={styles.header}>
            <Pressable onPress={() => router.push('/admin-profile')} style={styles.profile} hitSlop={4}>
              <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}>
                <Image
                  source={{ uri: user?.profileImage || AVATAR_FALLBACK }}
                  placeholder={{ uri: AVATAR_FALLBACK }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={300}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.greeting, { color: c.muted }]} numberOfLines={1}>
                  {timeOfDayGreeting(now)},
                </Text>
                <Text style={[styles.name, { color: c.fg }]} numberOfLines={1}>
                  {firstName} 👋
                </Text>
              </View>
            </Pressable>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push('/admin-search' as any)}
                style={({ pressed }) => [styles.iconBtn, { backgroundColor: c.card }, !isDark && softShadow, pressed && { opacity: 0.7 }]}
                accessibilityLabel="Search"
              >
                <Search size={20} color={c.body} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/notifications')}
                style={({ pressed }) => [styles.iconBtn, { backgroundColor: c.card }, !isDark && softShadow, pressed && { opacity: 0.7 }]}
                accessibilityLabel={`Notifications, ${unreadCount} unread`}
              >
                <Bell size={20} color={c.body} />
                {unreadCount > 0 && (
                  <View style={[styles.badge, { borderColor: c.card }]}>
                    <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          {isConnected === false && (
            <View style={styles.offline}>
              <WifiOff size={16} color="#E11D48" />
              <Text style={styles.offlineText}>You're offline — showing saved data</Text>
            </View>
          )}

          {/* ─── Hero + primary actions ───────────────────────────────── */}
          <AdminHeroCard
            totalStudents={stats?.students}
            attendanceToday={attendanceToday}
            schoolAverage={schoolAverage}
            currentTerm={currentTerm}
            currentSession={currentSession}
            onPress={() => router.push('/(admin-tabs)/students')}
            onOpenReport={() => setIsReportOpen(true)}
          />
          <AdminActionRow isDark={isDark} />
          <AdminMiniStats stats={stats} isLoading={isStatsLoading} isDark={isDark} />

          {/* ─── Insights ─────────────────────────────────────────────── */}
          <AdminAttendanceWeek isDark={isDark} />
          <SchoolPerformance
            analysis={analysis}
            isLoading={isAnalysisLoading}
            hasPerformanceAccess={hasPerformanceAccess === true}
          />
          <AdminSubjectList isDark={isDark} />

          {/* ─── Operations ───────────────────────────────────────────── */}
          <ExamStatus />
          <StaffInsights />
          <AdminRecentActivity isDark={isDark} />
          <UsageLimitsCard />
        </ScrollView>
      </SafeAreaView>

      <AdminWeeklyReportSheet
        visible={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        isDark={isDark}
        schoolName={schoolName}
        currentTerm={currentTerm}
        currentSession={currentSession}
        stats={stats}
        analysis={analysis}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 112 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden' },
  greeting: { fontFamily: FONT.regular, fontSize: TYPE.body },
  name: { fontFamily: FONT.bold, fontSize: TYPE.title, marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: '#F43F5E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontFamily: FONT.bold, fontSize: TYPE.meta, lineHeight: 13 },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(244,63,94,0.08)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  offlineText: { fontFamily: FONT.bold, fontSize: TYPE.body, color: '#E11D48' },
});
