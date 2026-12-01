import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, ArrowUpRight, RefreshCw, CheckCircle2 } from 'lucide-react-native';
import { useSubscriptionUsage } from '@/lib/api/hooks/useSubscriptionUsage';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, EmptyState, ProgressBar, palette, TYPE, FONT } from './home/DashboardCard';

interface UsageLimitsCardProps {
  primaryColor?: string;
  title?: string;
  role?: 'ADMIN' | 'PARENT' | 'TEACHER' | 'STUDENT';
}

const pct = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Number(v))) : 0);
const fmtLimit = (v: unknown) => (typeof v === 'number' && v >= 999999 ? '∞' : String(v ?? '—'));

/** Plan usage against limits (web: UsageLimitsCard). */
export const UsageLimitsCard = ({ primaryColor = '#2563EB', title = 'Plan usage', role = 'ADMIN' }: UsageLimitsCardProps) => {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);
  const { data, isLoading, isError, refetch } = useSubscriptionUsage();

  if (isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  if (isError || !data) {
    return (
      <DashboardCard isDark={isDark}>
        <EmptyState
          isDark={isDark}
          icon={<AlertTriangle size={20} color="#f59e0b" />}
          title="Couldn't load plan usage"
          message="Check your connection and try again."
          ctaLabel="Retry"
          onCta={() => refetch()}
        />
      </DashboardCard>
    );
  }

  const { usage = {}, limits = {}, percentages = {}, planName, subscriptionStatus, isTrial } = data as any;

  const metrics =
    role === 'ADMIN'
      ? [
          { label: 'Students', count: usage.students, limit: limits.students, percent: percentages.students },
          { label: 'Teachers', count: usage.teachers, limit: limits.teachers, percent: percentages.teachers },
          { label: 'Classes', count: usage.classes, limit: limits.classes, percent: percentages.classes },
          { label: 'Exams', count: usage.exams, limit: limits.exams, percent: percentages.exams },
          { label: 'Storage', count: `${usage.storageGb ?? 0} GB`, limit: `${limits.storageGb ?? 0} GB`, percent: percentages.storage },
          { label: 'AI usage', count: usage.aiUsage, limit: limits.aiUsage, percent: percentages.aiUsage },
        ]
      : [];

  const includedFeatures = ((data as any).planFeatures || []).filter((f: any) => f?.enabled && !(f.limit > 0));
  const hasWarning = metrics.some((m) => pct(m.percent) >= 80);
  const barColor = (p: number) => (p >= 90 ? '#f43f5e' : p >= 80 ? '#f59e0b' : primaryColor);
  const status = isTrial ? 'Trial' : subscriptionStatus ? String(subscriptionStatus).toLowerCase().replace(/^\w/, (s) => s.toUpperCase()) : '';

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title={title}
        subtitle={planName ? `${planName} plan` : undefined}
        right={status ? <Pill isDark={isDark} color={hasWarning ? '#f59e0b' : '#10b981'} label={status} /> : undefined}
      />

      {hasWarning && (
        <View style={[styles.warning, { backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#fffbeb' }]}>
          <AlertTriangle size={16} color="#d97706" />
          <Text style={[styles.warningText, { color: isDark ? '#fcd34d' : '#92400e' }]}>
            You're close to a plan limit. Upgrade to keep adding records.
          </Text>
        </View>
      )}

      {metrics.map((m) => {
        const p = pct(m.percent);
        return (
          <View key={m.label} style={styles.metric}>
            <View style={styles.metricTop}>
              <Text style={[styles.metricLabel, { color: c.muted }]}>{m.label}</Text>
              <Text style={[styles.metricValue, { color: p >= 80 ? barColor(p) : c.fg }]}>
                {String(m.count ?? 0)}
                <Text style={[styles.metricLimit, { color: c.faint }]}> / {fmtLimit(m.limit)}</Text>
              </Text>
            </View>
            <ProgressBar isDark={isDark} percent={p} color={barColor(p)} />
          </View>
        );
      })}

      {includedFeatures.length > 0 && (
        <View style={[styles.features, { borderTopColor: c.divider }]}>
          <Text style={[styles.featuresTitle, { color: c.faint }]}>Included in your plan</Text>
          <View style={styles.chips}>
            {includedFeatures.map((f: any) => (
              <View key={f.name ?? f.label} style={[styles.chip, { backgroundColor: c.inset, borderColor: c.divider }]}>
                <CheckCircle2 size={12} color="#10b981" />
                <Text style={[styles.chipText, { color: c.body }]}>{f.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <Pressable
        onPress={() => router.push('/admin-subscription' as any)}
        style={({ pressed }) => [
          styles.cta,
          { backgroundColor: hasWarning ? '#f59e0b' : primaryColor },
          pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        ]}
      >
        <Text style={styles.ctaText}>{hasWarning ? 'Upgrade plan' : 'Manage plan'}</Text>
        <ArrowUpRight size={16} color="#fff" />
      </Pressable>
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginBottom: 16 },
  warningText: { flex: 1, fontFamily: FONT.regular, fontSize: TYPE.meta, lineHeight: 16 },
  metric: { marginBottom: 16 },
  metricTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 },
  metricLabel: { fontFamily: FONT.regular, fontSize: TYPE.body },
  metricValue: { fontFamily: FONT.bold, fontSize: TYPE.body },
  metricLimit: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  features: { borderTopWidth: 1, paddingTop: 16, marginBottom: 8 },
  featuresTitle: { fontFamily: FONT.bold, fontSize: TYPE.meta, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, minHeight: 48, marginTop: 8 },
  ctaText: { color: '#fff', fontFamily: FONT.bold, fontSize: TYPE.body },
});
