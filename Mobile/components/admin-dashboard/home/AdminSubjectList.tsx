import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { BookOpen, Calculator, FlaskConical, Globe2, Languages, Palette, Music, Dumbbell, Laptop, Landmark } from 'lucide-react-native';
import { useAiInsightsAccess, useMyPerformanceAnalysis } from '@/lib/api/hooks/useSchool';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, EmptyState, ProgressBar, IconBadge, palette, tint, TintName, ACCENT, TYPE, FONT } from './DashboardCard';

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const COLLAPSED = 4;

/** Pick an icon + tint from the subject name so the list is scannable at a glance. */
function subjectStyle(name: string, index: number): { Icon: typeof BookOpen; tint: TintName } {
  const n = name.toLowerCase();
  if (/math|algebra|calc|further/.test(n)) return { Icon: Calculator, tint: 'blue' };
  if (/phys|chem|bio|science|agric/.test(n)) return { Icon: FlaskConical, tint: 'mint' };
  if (/english|literat|french|yoruba|igbo|hausa|arabic|language/.test(n)) return { Icon: Languages, tint: 'pink' };
  if (/geog|social|civic|history|govern/.test(n)) return { Icon: Globe2, tint: 'sky' };
  if (/econ|account|commerce|business|finance/.test(n)) return { Icon: Landmark, tint: 'amber' };
  if (/comput|ict|tech|coding/.test(n)) return { Icon: Laptop, tint: 'sky' };
  if (/art|draw|fine|creative/.test(n)) return { Icon: Palette, tint: 'peach' };
  if (/music/.test(n)) return { Icon: Music, tint: 'pink' };
  if (/physical|sport|p\.?e\b|health/.test(n)) return { Icon: Dumbbell, tint: 'peach' };
  const cycle: TintName[] = ['blue', 'peach', 'pink', 'sky', 'mint', 'amber'];
  return { Icon: BookOpen, tint: cycle[index % cycle.length] };
}

/**
 * Subject averages as the Statistics reference's category list: icon · name · bar · value.
 * Easier to read on a phone than an x-axis of truncated subject names.
 */
export function AdminSubjectList({ isDark }: { isDark: boolean }) {
  const c = palette(isDark);
  const { data: hasAccess } = useAiInsightsAccess();
  const { data: analysis, isLoading } = useMyPerformanceAnalysis();
  const [expanded, setExpanded] = useState(false);

  const subjects = useMemo(
    () =>
      (Array.isArray(analysis?.subjectBreakdown) ? analysis.subjectBreakdown : [])
        .filter((s: any) => s && s.name)
        .map((s: any) => ({ name: String(s.name), average: Math.round(num(s.average)) }))
        .sort((a: any, b: any) => b.average - a.average),
    [analysis]
  );

  // The locked/upgrade prompt is shown once, by the performance overview card
  if (hasAccess !== true) return null;
  if (isLoading && !analysis) return <PulseSkeleton height={280} style={styles.skeleton} />;

  const visible = expanded ? subjects : subjects.slice(0, COLLAPSED);

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Subjects"
        subtitle="Average score, best first"
        actionLabel={subjects.length > COLLAPSED ? (expanded ? 'Show less' : `See all ${subjects.length}`) : undefined}
        onAction={subjects.length > COLLAPSED ? () => setExpanded((e) => !e) : undefined}
      />

      {subjects.length === 0 ? (
        <EmptyState
          isDark={isDark}
          icon={<BookOpen size={20} color={ACCENT} />}
          title="No subject scores yet"
          message="Averages appear once teachers publish assessment or exam scores."
          ctaLabel="Open exams"
          onCta={() => router.push('/(admin-tabs)/exams' as any)}
        />
      ) : (
        visible.map((s: any, i: number) => {
          const { Icon, tint: t } = subjectStyle(s.name, i);
          const { fg } = tint(t, isDark);
          return (
            <View key={s.name} style={[styles.row, i < visible.length - 1 && { marginBottom: 16 }]}>
              <IconBadge isDark={isDark} tintName={t} size={44}>
                <Icon size={20} color={fg} />
              </IconBadge>
              <View style={{ flex: 1, gap: 8 }}>
                <View style={styles.rowTop}>
                  <Text style={[styles.name, { color: c.fg }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={[styles.value, { color: s.average < 50 ? '#E11D48' : c.fg }]}>{s.average}%</Text>
                </View>
                <ProgressBar isDark={isDark} percent={s.average} color={s.average < 50 ? '#F43F5E' : fg} />
              </View>
            </View>
          );
        })
      )}

      {subjects.length > COLLAPSED && !expanded ? (
        <Pressable onPress={() => setExpanded(true)} style={styles.moreHint} hitSlop={8}>
          <Text style={[styles.moreText, { color: c.faint }]}>+{subjects.length - COLLAPSED} more subjects</Text>
        </Pressable>
      ) : null}
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontFamily: FONT.bold, fontSize: TYPE.body, flex: 1 },
  value: { fontFamily: FONT.bold, fontSize: TYPE.body },
  moreHint: { alignItems: 'center', paddingTop: 16 },
  moreText: { fontFamily: FONT.regular, fontSize: TYPE.meta },
});
