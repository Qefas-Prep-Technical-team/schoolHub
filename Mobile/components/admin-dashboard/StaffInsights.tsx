import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Users, UserX, Building, CheckCircle2, ChevronRight } from 'lucide-react-native';
import { useMyDashboardSummary } from '@/lib/api/hooks/useSchool';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, StatTile, EmptyState, ProgressBar, palette, TYPE, FONT } from './home/DashboardCard';

interface StaffInsightsProps {
  primaryColor?: string;
}

type Insight = {
  id: string;
  title: string;
  description: string;
  Icon: typeof Users;
  color: string;
  severity: 'Action' | 'Review' | 'Good';
  route?: string;
};

/** Teacher coverage and assignment alerts (web: StaffInsights). Every number comes from the API. */
export const StaffInsights = (_props: StaffInsightsProps) => {
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);
  const { data: summary, isLoading } = useMyDashboardSummary();

  const classes: any[] = Array.isArray(summary?.classesSummary) ? summary.classesSummary : [];
  const unassignedCount = Number(summary?.unassignedCount) || 0;
  const unassignedNames: string[] = (Array.isArray(summary?.unassignedTeachers) ? summary.unassignedTeachers : [])
    .map((t: any) => t?.name)
    .filter(Boolean);

  const metrics = useMemo(() => {
    const covered = classes.filter((cl) => (Number(cl?.teacherCount) || 0) > 0).length;
    const assignments = classes.reduce((a, cl) => a + (Number(cl?.teacherCount) || 0), 0);
    return {
      covered,
      uncovered: classes.filter((cl) => !(Number(cl?.teacherCount) > 0)),
      assignments,
      coverage: classes.length > 0 ? Math.round((covered / classes.length) * 100) : 0,
    };
  }, [classes]);

  const insights = useMemo<Insight[]>(() => {
    const list: Insight[] = [];
    if (unassignedCount > 0) {
      list.push({
        id: 'unassigned',
        title: `${unassignedCount} teacher${unassignedCount === 1 ? '' : 's'} without a class`,
        description: unassignedNames.length
          ? `${unassignedNames.join(', ')}${unassignedCount > unassignedNames.length ? ' and others' : ''} are waiting for an assignment.`
          : 'Some teachers are waiting for a class assignment.',
        Icon: UserX,
        color: '#f43f5e',
        severity: 'Action',
        route: '/(admin-tabs)/teachers',
      });
    }
    if (metrics.uncovered.length > 0) {
      list.push({
        id: 'coverage',
        title: `${metrics.uncovered.length} class${metrics.uncovered.length === 1 ? '' : 'es'} without a teacher`,
        description: `Including ${metrics.uncovered.slice(0, 2).map((cl) => cl?.name).filter(Boolean).join(', ')}.`,
        Icon: Building,
        color: '#f59e0b',
        severity: 'Review',
        route: '/(admin-tabs)/classes',
      });
    } else if (classes.length > 0) {
      list.push({
        id: 'covered',
        title: 'Every class has a teacher',
        description: `All ${classes.length} classes have at least one assigned teacher.`,
        Icon: CheckCircle2,
        color: '#10b981',
        severity: 'Good',
      });
    }
    return list;
  }, [unassignedCount, unassignedNames, metrics.uncovered, classes.length]);

  if (isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  const coverageColor = metrics.coverage >= 90 ? '#10b981' : metrics.coverage >= 60 ? '#f59e0b' : '#f43f5e';

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Staff"
        subtitle="Teacher coverage across classes"
        actionLabel="Teachers"
        onAction={() => router.push('/(admin-tabs)/teachers')}
      />

      {classes.length === 0 && unassignedCount === 0 ? (
        <EmptyState
          isDark={isDark}
          icon={<Users size={20} color={c.faint} />}
          title="No staffing data yet"
          message="Add classes and assign teachers to see coverage here."
          ctaLabel="Manage teachers"
          onCta={() => router.push('/(admin-tabs)/teachers')}
        />
      ) : (
        <>
          <View style={styles.coverageRow}>
            <Text style={[styles.coverageValue, { color: c.fg }]}>{metrics.coverage}%</Text>
            <Text style={[styles.coverageLabel, { color: c.muted }]}>
              of classes covered ({metrics.covered}/{classes.length})
            </Text>
          </View>
          <ProgressBar isDark={isDark} percent={metrics.coverage} color={coverageColor} />

          <View style={styles.tiles}>
            <StatTile isDark={isDark} value={metrics.assignments} label="Assignments" />
            <StatTile isDark={isDark} value={classes.length} label="Classes" />
            <StatTile
              isDark={isDark}
              value={unassignedCount}
              label="Unassigned"
              color={unassignedCount > 0 ? '#f43f5e' : undefined}
            />
          </View>

          {insights.map((ins) => (
            <Pressable
              key={ins.id}
              onPress={ins.route ? () => router.push(ins.route as any) : undefined}
              disabled={!ins.route}
              style={({ pressed }) => [styles.insight, { borderColor: c.divider }, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.insightIcon, { backgroundColor: isDark ? `${ins.color}26` : `${ins.color}14` }]}>
                <ins.Icon size={16} color={ins.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.insightTop}>
                  <Text style={[styles.insightTitle, { color: c.fg }]} numberOfLines={1}>
                    {ins.title}
                  </Text>
                  <Pill isDark={isDark} color={ins.color} label={ins.severity} />
                </View>
                <Text style={[styles.insightText, { color: c.muted }]} numberOfLines={2}>
                  {ins.description}
                </Text>
              </View>
              {ins.route ? <ChevronRight size={16} color={c.faint} /> : null}
            </Pressable>
          ))}
        </>
      )}
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  coverageRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  coverageValue: { fontFamily: FONT.bold, fontSize: TYPE.display, letterSpacing: -0.8 },
  coverageLabel: { fontFamily: FONT.regular, fontSize: TYPE.body, flexShrink: 1 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 8 },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 8 },
  insightIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  insightTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  insightTitle: { fontFamily: FONT.bold, fontSize: TYPE.body, flex: 1 },
  insightText: { fontFamily: FONT.regular, fontSize: TYPE.meta, lineHeight: 16, marginTop: 4 },
});
