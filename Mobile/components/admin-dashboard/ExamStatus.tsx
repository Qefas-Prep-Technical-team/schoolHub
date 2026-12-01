import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Clock, Calendar, CheckCircle2, FileText } from 'lucide-react-native';
import { useExams } from '@/lib/api/hooks/useExams';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, EmptyState, palette, TYPE, FONT } from './home/DashboardCard';

interface ExamStatusProps {
  primaryColor?: string;
}

type Status = 'ongoing' | 'upcoming' | 'completed';

const STATUS: Record<Status, { label: string; color: string; Icon: typeof Clock }> = {
  ongoing: { label: 'Ongoing', color: '#f59e0b', Icon: Clock },
  upcoming: { label: 'Upcoming', color: '#2563EB', Icon: Calendar },
  completed: { label: 'Completed', color: '#64748b', Icon: CheckCircle2 },
};

function statusOf(e: any, now: Date): Status {
  const start = e?.startDate ? new Date(e.startDate) : null;
  const end = e?.endDate ? new Date(e.endDate) : null;
  if (e?.status === 'PUBLISHED') {
    if (start && now >= start && (!end || now <= end)) return 'ongoing';
    if (end && now > end) return 'completed';
  }
  return 'upcoming';
}

/** Latest exams with a live status (web: ExamStatus). */
export const ExamStatus = (_props: ExamStatusProps) => {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const c = palette(isDark);

  // Only request 5 exams — the card shows 5.
  const { data: examsData, isLoading } = useExams({ limit: 5 });

  const exams = useMemo(() => {
    const now = new Date();
    return (Array.isArray(examsData) ? examsData : []).slice(0, 5).map((e: any) => {
      const start = e?.startDate ? new Date(e.startDate) : null;
      return {
        id: String(e?.id ?? Math.random()),
        title: e?.title || 'Untitled exam',
        subject: e?.subjectPapers?.length > 1 ? `${e.subjectPapers.length} subjects` : e?.subjectPapers?.[0]?.title || 'Subject',
        className: e?.class?.name || 'All classes',
        date: start ? start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date',
        status: statusOf(e, now),
      };
    });
  }, [examsData]);

  const counts = useMemo(
    () => exams.reduce((acc, e) => ({ ...acc, [e.status]: (acc[e.status] ?? 0) + 1 }), {} as Record<Status, number>),
    [exams]
  );

  if (isLoading) return <PulseSkeleton height={320} style={styles.skeleton} />;

  const openExams = () => router.push('/(admin-tabs)/exams' as any);

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Exams"
        subtitle={
          exams.length > 0
            ? `${counts.ongoing ?? 0} ongoing · ${counts.upcoming ?? 0} upcoming`
            : 'Schedule and track assessments'
        }
        actionLabel="See all"
        onAction={openExams}
      />

      {exams.length === 0 ? (
        <EmptyState
          isDark={isDark}
          icon={<FileText size={20} color={c.faint} />}
          title="No exams scheduled"
          message="Create an exam and it will show here with its live status."
          ctaLabel="Go to exams"
          onCta={openExams}
        />
      ) : (
        exams.map((exam, i) => {
          const s = STATUS[exam.status];
          return (
            <Pressable
              key={exam.id}
              onPress={openExams}
              style={({ pressed }) => [
                styles.row,
                i < exams.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.divider },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.icon, { backgroundColor: isDark ? `${s.color}26` : `${s.color}14` }]}>
                <s.Icon size={16} color={s.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: c.fg }]} numberOfLines={1}>
                  {exam.title}
                </Text>
                <Text style={[styles.meta, { color: c.faint }]} numberOfLines={1}>
                  {exam.subject} · {exam.className} · {exam.date}
                </Text>
              </View>
              <Pill isDark={isDark} color={s.color} label={s.label} />
            </Pressable>
          );
        })
      )}
    </DashboardCard>
  );
};

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.bold, fontSize: TYPE.body },
  meta: { fontFamily: FONT.regular, fontSize: TYPE.meta, marginTop: 2 },
});
