import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GraduationCap, ChevronRight } from 'lucide-react-native';
import { HERO_GRADIENT, TYPE, FONT } from './DashboardCard';

interface Props {
  totalStudents?: number;
  attendanceToday?: number | null;
  schoolAverage?: number | null;
  currentTerm: string;
  currentSession: string;
  onPress?: () => void;
  onOpenReport: () => void;
}

const fmtPct = (v?: number | null) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${Math.round(v)}%`);

/**
 * The dashboard's "peak" element — the reference's gradient balance card, carrying the
 * one number an admin checks first (enrolment) plus today's attendance and the school average.
 */
export function AdminHeroCard({
  totalStudents,
  attendanceToday,
  schoolAverage,
  currentTerm,
  currentSession,
  onPress,
  onOpenReport,
}: Props) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.shadow, pressed && { transform: [{ scale: 0.99 }] }]}>
      <LinearGradient colors={HERO_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        {/* Soft decorative orbs (subtle — not a busy gradient show) */}
        <View style={[styles.orb, { width: 200, height: 200, top: -80, right: -60 }]} />
        <View style={[styles.orb, { width: 140, height: 140, bottom: -70, left: -30, opacity: 0.08 }]} />

        <View style={styles.topRow}>
          <View style={styles.termPill}>
            <View style={styles.liveDot} />
            <Text style={styles.termText} numberOfLines={1}>
              {currentTerm} · {currentSession}
            </Text>
          </View>
          <View style={styles.chip}>
            <GraduationCap size={20} color="#fff" />
          </View>
        </View>

        <Text style={styles.label}>Total students</Text>
        <Text style={styles.value}>{(Number(totalStudents) || 0).toLocaleString()}</Text>

        <View style={styles.divider} />

        <View style={styles.bottomRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subLabel}>Attendance today</Text>
            <Text style={styles.subValue}>{fmtPct(attendanceToday)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.subLabel}>School average</Text>
            <Text style={styles.subValue}>{fmtPct(schoolAverage)}</Text>
          </View>
          <Pressable
            onPress={onOpenReport}
            hitSlop={8}
            style={({ pressed }) => [styles.reportBtn, pressed && { opacity: 0.8 }]}
            accessibilityLabel="Open weekly report"
          >
            <Text style={styles.reportText}>Report</Text>
            <ChevronRight size={14} color="#1E40AF" />
          </Pressable>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 28,
    marginBottom: 32,
    ...Platform.select({
      ios: { shadowColor: '#1E40AF', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.3, shadowRadius: 24 },
      android: { elevation: 8, shadowColor: '#1E40AF' },
    }),
  },
  card: { borderRadius: 28, padding: 24, overflow: 'hidden' },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: '#ffffff', opacity: 0.12 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  termPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    flexShrink: 1,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#7CF3B4' },
  termText: { color: '#fff', fontFamily: FONT.regular, fontSize: TYPE.meta, flexShrink: 1 },
  chip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { color: 'rgba(255,255,255,0.75)', fontFamily: FONT.regular, fontSize: TYPE.body },
  value: { color: '#fff', fontFamily: FONT.bold, fontSize: TYPE.display, letterSpacing: -0.8, marginTop: 4 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.16)', marginVertical: 16 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  subLabel: { color: 'rgba(255,255,255,0.7)', fontFamily: FONT.regular, fontSize: TYPE.meta },
  subValue: { color: '#fff', fontFamily: FONT.bold, fontSize: TYPE.title, marginTop: 4 },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 12,
    minHeight: 36,
  },
  reportText: { color: '#1E40AF', fontFamily: FONT.bold, fontSize: TYPE.body },
});
