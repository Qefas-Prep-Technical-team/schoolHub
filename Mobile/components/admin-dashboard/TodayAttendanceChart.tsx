import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { CheckCircle2, XCircle, Clock, CalendarCheck, ChevronRight } from 'lucide-react-native';
import { useMyTodayAttendance } from '@/lib/api/hooks/useSchool';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, StatTile, EmptyState, palette, TYPE, FONT } from './home/DashboardCard';

interface TodayAttendanceChartProps {
  primaryColor?: string;
  onNavigate?: () => void;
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

export const TodayAttendanceChart = ({ primaryColor = '#4f46e5', onNavigate }: TodayAttendanceChartProps) => {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);
  const { width: screenWidth } = useWindowDimensions();

  const today = new Date();
  const dateKey = today.toISOString().split('T')[0];
  const { data: classes = [], isLoading } = useMyTodayAttendance(dateKey);
  const list: any[] = Array.isArray(classes) ? classes : [];

  const chartData = useMemo(() => {
    const top = list.slice(0, 6); // readable on a phone
    return {
      labels: top.map((cl) => {
        const name = String(cl?.className ?? '');
        return name.length > 5 ? `${name.substring(0, 5)}…` : name;
      }),
      data: top.map((cl) => toFinite(cl?.rate)),
    };
  }, [list]);

  const totals = useMemo(() => {
    const sum = (k: string) => list.reduce((acc, cl) => acc + toFinite(cl?.[k]), 0);
    const present = sum('present');
    const total = sum('total');
    return { present, absent: sum('absent'), late: sum('late'), rate: total > 0 ? Math.round((present / total) * 100) : null };
  }, [list]);

  if (isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  const rateColor = totals.rate === null ? c.faint : totals.rate >= 80 ? '#10b981' : totals.rate >= 60 ? '#f59e0b' : '#f43f5e';
  const dateLabel = today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Attendance today"
        subtitle={dateLabel}
        right={<Pill isDark={isDark} color={rateColor} label={totals.rate === null ? 'Not marked' : `${totals.rate}% present`} />}
      />

      <View style={styles.tiles}>
        <StatTile isDark={isDark} value={totals.present} label="Present" color="#10b981" icon={<CheckCircle2 size={12} color="#10b981" />} />
        <StatTile isDark={isDark} value={totals.absent} label="Absent" color="#f43f5e" icon={<XCircle size={12} color="#f43f5e" />} />
        <StatTile isDark={isDark} value={totals.late} label="Late" color="#f59e0b" icon={<Clock size={12} color="#f59e0b" />} />
      </View>

      {chartData.data.length > 0 ? (
        <View style={styles.chart}>
          <LineChart
            data={{ labels: chartData.labels, datasets: [{ data: chartData.data }] }}
            width={screenWidth - 64} // screen gutter 16×2 + card padding 16×2
            height={168}
            yAxisSuffix="%"
            fromZero
            chartConfig={{
              backgroundGradientFrom: c.card,
              backgroundGradientFromOpacity: 0,
              backgroundGradientTo: c.card,
              backgroundGradientToOpacity: 0,
              decimalPlaces: 0,
              color: (o = 1) => `rgba(${hexToRgb(primaryColor)}, ${o})`,
              labelColor: () => c.faint,
              strokeWidth: 3,
              propsForLabels: { fontFamily: FONT.regular, fontSize: TYPE.meta },
              propsForBackgroundLines: { stroke: c.divider, strokeDasharray: '4 4' },
              propsForDots: { r: '4', strokeWidth: '2', stroke: c.card },
            }}
            bezier
            withVerticalLines={false}
            style={{ marginLeft: -16 }}
          />
        </View>
      ) : (
        <EmptyState
          isDark={isDark}
          icon={<CalendarCheck size={20} color={c.faint} />}
          title="No attendance marked yet"
          message="Once teachers mark today's register, class rates will chart here."
          ctaLabel={onNavigate ? 'Go to classes' : undefined}
          onCta={onNavigate}
        />
      )}

      <Pressable
        onPress={onNavigate}
        disabled={!onNavigate}
        style={({ pressed }) => [styles.footer, { borderTopColor: c.divider }, pressed && { opacity: 0.7 }]}
      >
        <Text style={[styles.footerText, { color: c.muted }]}>
          {list.length} class{list.length === 1 ? '' : 'es'} reporting
        </Text>
        {onNavigate ? (
          <View style={styles.footerAction}>
            <Text style={styles.footerLink}>All classes</Text>
            <ChevronRight size={14} color="#4f46e5" />
          </View>
        ) : null}
      </Pressable>
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  tiles: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chart: { alignItems: 'center', overflow: 'hidden' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 12, marginTop: 8, minHeight: 44 },
  footerText: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerLink: { color: '#4f46e5', fontFamily: FONT.bold, fontSize: TYPE.body },
});
