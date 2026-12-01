/**
 * Admins without a plan land here after sign-in, like the web's /select-plan.
 * Plan purchase happens on the web checkout, so this screen opens it and then
 * re-checks the account once the admin comes back.
 */
import React, { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { Gem, ExternalLink, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { clearTokens } from '@/lib/auth/secure-store';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { WEB_URL } from '@/lib/config';
import { ROLE_THEMES } from '@/lib/theme/roleTheme';
import { showErrorToast, showInfoToast } from '@/lib/utils/toast';

const theme = ROLE_THEMES.admin;

const PERKS = [
  'Manage teachers, students and parents',
  'Exams, CA, grades and report cards',
  'Attendance, timetables and school analytics',
];

export default function SelectPlanScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isDark = useColorScheme() === 'dark';
  const [checking, setChecking] = useState(false);

  const c = {
    bg: isDark ? '#020617' : '#f8fafc',
    card: isDark ? '#0f172a' : '#ffffff',
    border: isDark ? '#1e293b' : '#e2e8f0',
    title: isDark ? '#ffffff' : '#0f172a',
    muted: isDark ? '#94a3b8' : '#64748b',
  };

  const openPlans = async () => {
    try {
      await WebBrowser.openBrowserAsync(`${WEB_URL}/select-plan`);
    } catch {
      showErrorToast({ title: 'Could not open the plans page' });
    }
  };

  const checkPlan = async () => {
    setChecking(true);
    try {
      const res = await apiClient.get('/auth/me');
      const user = res.data?.data?.user || res.data?.data || res.data?.user;
      if (user?.plan) {
        router.replace('/');
      } else {
        showInfoToast({ title: 'No active plan yet', message: 'Choose a plan on the web, then check again.' });
      }
    } catch (e: any) {
      showErrorToast({ title: 'Could not check your plan', message: e?.response?.data?.message });
    } finally {
      setChecking(false);
    }
  };

  const signOut = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore — clear locally regardless
    }
    await clearTokens();
    queryClient.clear();
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconTile}>
          <Gem size={30} color="#ffffff" />
        </LinearGradient>

        <Text style={[styles.title, { color: c.title }]}>Choose your plan</Text>
        <Text style={[styles.subtitle, { color: c.muted }]}>
          Your school account is ready. Pick a plan to unlock your management console.
        </Text>

        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          {PERKS.map((perk) => (
            <View key={perk} style={styles.perkRow}>
              <CheckCircle2 size={18} color={isDark ? theme.light : theme.primary} />
              <Text style={[styles.perk, { color: c.title }]}>{perk}</Text>
            </View>
          ))}
        </View>

        <View style={{ flex: 1 }} />

        <Pressable onPress={openPlans} style={({ pressed }) => [styles.primaryBtn, { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 }]}>
          <Text style={styles.primaryText}>View plans</Text>
          <ExternalLink size={18} color="#ffffff" />
        </Pressable>

        <Pressable
          onPress={checkPlan}
          disabled={checking}
          style={({ pressed }) => [styles.secondaryBtn, { borderColor: c.border, backgroundColor: c.card, opacity: pressed || checking ? 0.8 : 1 }]}
        >
          {checking ? <ActivityIndicator size="small" color={theme.primary} /> : <RefreshCw size={16} color={c.title} />}
          <Text style={[styles.secondaryText, { color: c.title }]}>I've activated my plan</Text>
        </Pressable>

        <Pressable onPress={signOut} style={styles.linkBtn}>
          <LogOut size={14} color={c.muted} />
          <Text style={[styles.linkText, { color: c.muted }]}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 24, alignItems: 'stretch' },
  iconTile: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 24 },
  title: { fontFamily: 'LexendBlack', fontSize: 28, letterSpacing: -0.8, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontFamily: 'Lexend', fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 28 },
  card: { borderWidth: 1, borderRadius: 24, padding: 20, gap: 14 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  perk: { fontFamily: 'Lexend', fontSize: 14, flex: 1 },
  primaryBtn: { height: 56, borderRadius: 16, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 },
  primaryText: { fontFamily: 'LexendBlack', fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#ffffff' },
  secondaryBtn: { height: 52, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 12 },
  secondaryText: { fontFamily: 'LexendBold', fontSize: 14 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16 },
  linkText: { fontFamily: 'LexendBold', fontSize: 13 },
});
