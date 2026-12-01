import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Lock, Sparkles, BarChart3 } from 'lucide-react-native';
import DonutChart from '../ui/DonutChart';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, palette, ACCENT, TYPE, FONT } from './home/DashboardCard';

interface SchoolPerformanceProps {
  analysis?: {
    averageScore?: number;
    totalAssessments?: number;
    letterGrade?: string;
    insight?: string;
    subjectBreakdown?: { name: string; average: number }[];
  } | null;
  isLoading?: boolean;
  hasPerformanceAccess?: boolean;
  primaryColor?: string;
}

const OUTER = 76;
const INNER = 56;

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Grade distribution across subjects (web: SchoolPerformance). Also the single AI upgrade prompt. */
export const SchoolPerformance = ({
  analysis,
  isLoading,
  hasPerformanceAccess = false,
  primaryColor = ACCENT,
}: SchoolPerformanceProps) => {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);

  const totalAssessments = num(analysis?.totalAssessments);
  const hasData = totalAssessments > 0;
  const avg = Math.round(num(analysis?.averageScore));
  const grade =
    analysis?.letterGrade && analysis.letterGrade !== 'N/A'
      ? analysis.letterGrade
      : hasData
        ? avg >= 75 ? 'A' : avg >= 60 ? 'B' : avg >= 50 ? 'C' : 'D'
        : '—';

  const segments = useMemo(() => {
    const list = Array.isArray(analysis?.subjectBreakdown) ? analysis!.subjectBreakdown! : [];
    const high = list.filter((s) => num(s?.average) >= 75).length;
    const mid = list.filter((s) => num(s?.average) >= 50 && num(s?.average) < 75).length;
    const low = list.filter((s) => num(s?.average) < 50).length;
    const total = high + mid + low || 1;
    return [
      { name: 'Excelling', hint: '75% and above', count: high, value: Math.round((high / total) * 100), color: primaryColor },
      { name: 'On track', hint: '50 – 74%', count: mid, value: Math.round((mid / total) * 100), color: '#F472B6' },
      { name: 'Needs review', hint: 'Below 50%', count: low, value: Math.round((low / total) * 100), color: '#FDBA74' },
    ];
  }, [analysis, primaryColor]);

  if (isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  if (!hasPerformanceAccess) {
    return (
      <DashboardCard isDark={isDark}>
        <View style={styles.locked}>
          <View style={[styles.lockIcon, { backgroundColor: c.accentSoft }]}>
            <Lock size={20} color={ACCENT} />
          </View>
          <Text style={[styles.lockedTitle, { color: c.fg }]}>Unlock AI performance insights</Text>
          <Text style={[styles.lockedText, { color: c.muted }]}>
            See subject averages, grade distribution and an AI briefing for your school every week.
          </Text>
          <Pressable
            onPress={() => router.push('/admin-subscription' as any)}
            style={({ pressed }) => [styles.upgradeBtn, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
          >
            <Sparkles size={16} color="#fff" />
            <Text style={styles.upgradeText}>View plans</Text>
          </Pressable>
        </View>
      </DashboardCard>
    );
  }

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Performance overview"
        subtitle="Subjects by average score"
        right={<Pill isDark={isDark} color={primaryColor} label={`${totalAssessments.toLocaleString()} records`} />}
      />

      <View style={styles.body}>
        <View style={styles.donutWrap}>
          {/* Track ring so the chart reads even with no data */}
          <View style={[styles.track, { borderColor: c.track }]} />
          {hasData && <DonutChart data={segments} innerRadius={INNER} outerRadius={OUTER} />}
          <View style={styles.center} pointerEvents="none">
            <Text style={[styles.grade, { color: c.fg }]}>{hasData ? `${avg}%` : '—'}</Text>
            <Text style={[styles.centerLabel, { color: c.faint }]}>{hasData ? `Grade ${grade}` : 'No data'}</Text>
          </View>
        </View>

        <View style={styles.legend}>
          {segments.map((s) => (
            <View key={s.name} style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: s.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.legendName, { color: c.body }]}>{s.name}</Text>
                <Text style={[styles.legendHint, { color: c.faint }]}>{s.hint}</Text>
              </View>
              <Text style={[styles.legendValue, { color: c.fg }]}>{hasData ? `${s.value}%` : '—'}</Text>
            </View>
          ))}
        </View>
      </View>

      {hasData && analysis?.insight ? (
        <View style={[styles.note, { backgroundColor: c.accentSoft }]}>
          <Sparkles size={16} color={ACCENT} />
          <Text style={[styles.noteText, { color: c.body }]} numberOfLines={3}>
            {analysis.insight.replace(/\s+/g, ' ').trim()}
          </Text>
        </View>
      ) : null}

      {!hasData && (
        <View style={[styles.note, { backgroundColor: c.inset }]}>
          <BarChart3 size={16} color={c.faint} />
          <Text style={[styles.noteText, { color: c.muted }]}>
            The distribution fills in as assessment and exam scores are published.
          </Text>
        </View>
      )}
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  donutWrap: { width: OUTER * 2, height: OUTER * 2, alignItems: 'center', justifyContent: 'center' },
  track: {
    position: 'absolute',
    width: OUTER * 2,
    height: OUTER * 2,
    borderRadius: OUTER,
    borderWidth: OUTER - INNER,
  },
  center: { position: 'absolute', alignItems: 'center' },
  grade: { fontFamily: FONT.bold, fontSize: TYPE.display, letterSpacing: -0.8 },
  centerLabel: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  legend: { flex: 1, gap: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { fontFamily: FONT.bold, fontSize: TYPE.body },
  legendHint: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  legendValue: { fontFamily: FONT.bold, fontSize: TYPE.body },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginTop: 16 },
  noteText: { flex: 1, fontFamily: FONT.regular, fontSize: TYPE.meta, lineHeight: 16 },
  locked: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  lockIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  lockedTitle: { fontFamily: FONT.bold, fontSize: TYPE.title, textAlign: 'center' },
  lockedText: { fontFamily: FONT.regular, fontSize: TYPE.body, textAlign: 'center', lineHeight: 20, paddingHorizontal: 8 },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 8,
    minHeight: 44,
  },
  upgradeText: { color: '#fff', fontFamily: FONT.bold, fontSize: TYPE.body },
});
