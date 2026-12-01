import React, { useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import { BookOpen, Trophy, TrendingUp } from 'lucide-react-native';
import { router } from 'expo-router';
import { useAiInsightsAccess, useMyPerformanceAnalysis } from '@/lib/api/hooks/useSchool';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, StatTile, EmptyState, palette, TYPE, FONT } from './home/DashboardCard';

interface AcademicPerformanceChartProps {
  primaryColor?: string;
  /** @deprecated kept for call-site compatibility; the school is resolved from the signed-in admin */
  stats?: any;
}

// Non-finite values (null/undefined/NaN) make react-native-svg crash natively on iOS
const toFinite = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const hexToRgb = (hex: string): string => {
  const parts = hex.replace('#', '').match(/.{2}/g);
  if (!parts || parts.length < 3) return '79, 70, 229';
  return parts.map((c) => parseInt(c, 16)).join(', ');
};

/**
 * Subject averages as a bar chart. The AI insight text lives in the hero banner, so it isn't
 * repeated here; when the plan has no AI insights this card hides and SchoolPerformance shows
 * the single upgrade prompt.
 */
export const AcademicPerformanceChart = ({ primaryColor = '#4f46e5' }: AcademicPerformanceChartProps) => {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);
  const { width: screenWidth } = useWindowDimensions();

  const { data: hasAccess, isLoading: isCheckingAccess } = useAiInsightsAccess();
  const { data: analysis, isLoading, error } = useMyPerformanceAnalysis();
  const isAccessDenied = hasAccess === false || (error as any)?.response?.status === 403;

  const breakdown = useMemo(
    () =>
      (Array.isArray(analysis?.subjectBreakdown) ? analysis.subjectBreakdown : [])
        .filter((s: any) => s && s.name)
        .map((s: any) => ({ name: String(s.name), average: Math.round(toFinite(s.average)) })),
    [analysis]
  );

  const summary = useMemo(() => {
    if (breakdown.length === 0) return { avg: 0, best: null as null | { name: string; average: number } };
    const avg = Math.round(breakdown.reduce((a: number, s: any) => a + s.average, 0) / breakdown.length);
    const best = breakdown.reduce((p: any, s: any) => (s.average > p.average ? s : p));
    return { avg, best };
  }, [breakdown]);

  if (isAccessDenied) return null;
  if (isCheckingAccess || isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  const top = breakdown.slice(0, 6); // readable on a phone

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader isDark={isDark} title="Subject performance" subtitle="Average score per subject" />

      {top.length > 0 ? (
        <>
          <View style={styles.tiles}>
            <StatTile
              isDark={isDark}
              value={`${summary.avg}%`}
              label="School average"
              icon={<TrendingUp size={12} color={primaryColor} />}
            />
            <StatTile
              isDark={isDark}
              value={summary.best ? `${summary.best.average}%` : '—'}
              label={summary.best ? `Best: ${summary.best.name}` : 'Best subject'}
              color="#10b981"
              icon={<Trophy size={12} color="#10b981" />}
            />
          </View>
          <View style={styles.chart}>
            <BarChart
              data={{
                labels: top.map((s: any) => s.name.substring(0, 4)),
                datasets: [{ data: top.map((s: any) => s.average) }],
              }}
              width={screenWidth - 64} // screen gutter 16×2 + card padding 16×2
              height={184}
              fromZero
              showValuesOnTopOfBars
              withInnerLines={false}
              yAxisLabel=""
              yAxisSuffix="%"
              chartConfig={{
                backgroundGradientFrom: c.card,
                backgroundGradientFromOpacity: 0,
                backgroundGradientTo: c.card,
                backgroundGradientToOpacity: 0,
                decimalPlaces: 0,
                barPercentage: 0.6,
                color: (o = 1) => `rgba(${hexToRgb(primaryColor)}, ${o})`,
                labelColor: () => c.faint,
                propsForLabels: { fontFamily: FONT.regular, fontSize: TYPE.meta },
              }}
              style={{ marginLeft: -16 }}
            />
          </View>
        </>
      ) : (
        <EmptyState
          isDark={isDark}
          icon={<BookOpen size={20} color={c.faint} />}
          title="No grades recorded yet"
          message="Subject averages appear once teachers publish assessment or exam scores."
          ctaLabel="Open exams"
          onCta={() => router.push('/(admin-tabs)/exams' as any)}
        />
      )}
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  tiles: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chart: { alignItems: 'center', overflow: 'hidden' },
});
