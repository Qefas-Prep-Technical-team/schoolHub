import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Animated } from 'react-native';
import { router } from 'expo-router';
import { CalendarCheck, CheckCircle2, XCircle, Clock } from 'lucide-react-native';
import { useWeeklyAttendance, AttendanceDay } from '@/lib/api/hooks/useSchool';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, Pill, StatTile, EmptyState, palette, ACCENT, TYPE, FONT } from './DashboardCard';

const BAR_HEIGHT = 120;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** yyyy-mm-dd in the device's local time (matches how the register is taken). */
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function currentWeek(today: Date) {
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return WEEKDAYS.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { label, date: d, iso: isoDate(d) };
  });
}

const rateColor = (r: number) => (r >= 80 ? '#10B981' : r >= 60 ? '#F59E0B' : '#F43F5E');

/**
 * Attendance this week — the fitness reference's date strip + highlighted bar chart.
 * Tap a day (in the strip or on a bar) to see that day's present / absent / late.
 */
export function AdminAttendanceWeek({ isDark }: { isDark: boolean }) {
  const c = palette(isDark);
  const today = useMemo(() => new Date(), []);
  const todayIso = isoDate(today);
  const week = useMemo(() => currentWeek(today), [today]);
  const [selected, setSelected] = useState(todayIso);

  const { data, isLoading } = useWeeklyAttendance();
  const byDate = useMemo(() => {
    const m = new Map<string, AttendanceDay>();
    (data?.days ?? []).forEach((d) => m.set(d.fullDate, d));
    return m;
  }, [data]);

  // Bars: weekdays always, weekend only when the API returned it (i.e. there were records)
  const bars = useMemo(
    () => week.filter((d, i) => i < 5 || byDate.has(d.iso)),
    [week, byDate]
  );

  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!data) return;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [data, grow]);

  if (isLoading && !data) return <PulseSkeleton height={400} style={styles.skeleton} />;

  const sel = byDate.get(selected);
  const selLabel = week.find((d) => d.iso === selected)?.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  const hasAny = (data?.totalRecords ?? 0) > 0;
  const monthLabel = today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Attendance"
        subtitle={monthLabel}
        right={hasAny ? <Pill isDark={isDark} color={rateColor(data!.rate)} label={`${data!.rate}% this week`} /> : undefined}
      />

      {/* Week strip */}
      <View style={styles.strip}>
        {week.map((d) => {
          const isSel = d.iso === selected;
          const isFuture = d.iso > todayIso;
          const isToday = d.iso === todayIso;
          return (
            <Pressable
              key={d.iso}
              disabled={isFuture}
              onPress={() => setSelected(d.iso)}
              style={[styles.day, isSel && { backgroundColor: ACCENT }, isFuture && { opacity: 0.35 }]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSel, disabled: isFuture }}
              accessibilityLabel={d.date.toDateString()}
            >
              <Text style={[styles.dayLabel, { color: isSel ? 'rgba(255,255,255,0.8)' : c.faint }]}>{d.label.charAt(0)}</Text>
              <Text style={[styles.dayNum, { color: isSel ? '#fff' : c.fg }]}>{String(d.date.getDate()).padStart(2, '0')}</Text>
              <View style={[styles.todayDot, { backgroundColor: isToday ? (isSel ? '#fff' : ACCENT) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>

      {!hasAny ? (
        <EmptyState
          isDark={isDark}
          icon={<CalendarCheck size={20} color={ACCENT} />}
          title="No register marked this week"
          message="Daily rates appear here as soon as teachers take attendance."
          ctaLabel="Go to classes"
          onCta={() => router.push('/(admin-tabs)/classes')}
        />
      ) : (
        <>
          {/* Bars */}
          <View style={styles.bars}>
            {bars.map((d) => {
              const bucket = byDate.get(d.iso);
              const rate = bucket && bucket.total > 0 ? Math.min(100, bucket.rate) : 0;
              const isSel = d.iso === selected;
              const isFuture = d.iso > todayIso;
              return (
                <Pressable
                  key={d.iso}
                  disabled={isFuture}
                  onPress={() => setSelected(d.iso)}
                  style={styles.barCol}
                  accessibilityLabel={`${d.label} ${bucket?.total ? `${rate}%` : 'no data'}`}
                >
                  <Text style={[styles.barPct, { color: isSel ? c.fg : c.faint }]}>
                    {bucket?.total ? `${rate}%` : '–'}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: c.inset }]}>
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height: `${Math.max(rate, bucket?.total ? 4 : 0)}%`,
                          backgroundColor: isSel ? ACCENT : isDark ? 'rgba(37,99,235,0.35)' : '#C7DBFE',
                          transform: [{ scaleY: grow }],
                          transformOrigin: 'bottom',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barDay, { color: isSel ? c.fg : c.faint, fontFamily: isSel ? FONT.bold : FONT.regular }]}>
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Selected day */}
          <Text style={[styles.selLabel, { color: c.muted }]}>{selLabel}</Text>
          {sel && sel.total > 0 ? (
            <View style={styles.tiles}>
              <StatTile isDark={isDark} value={sel.present} label="Present" color="#10B981" icon={<CheckCircle2 size={12} color="#10B981" />} />
              <StatTile isDark={isDark} value={sel.absent} label="Absent" color="#F43F5E" icon={<XCircle size={12} color="#F43F5E" />} />
              <StatTile isDark={isDark} value={sel.late} label="Late" color="#F59E0B" icon={<Clock size={12} color="#F59E0B" />} />
            </View>
          ) : (
            <View style={[styles.noDay, { backgroundColor: c.inset }]}>
              <Text style={[styles.noDayText, { color: c.muted }]}>No register was marked on this day.</Text>
            </View>
          )}
        </>
      )}
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  strip: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  day: { width: 40, borderRadius: 20, paddingVertical: 8, alignItems: 'center', gap: 4 },
  dayLabel: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  dayNum: { fontFamily: FONT.bold, fontSize: TYPE.body },
  todayDot: { width: 4, height: 4, borderRadius: 2 },
  bars: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, marginBottom: 16 },
  barCol: { flex: 1, alignItems: 'center', gap: 8 },
  barPct: { fontFamily: FONT.bold, fontSize: TYPE.meta },
  barTrack: { width: '100%', maxWidth: 32, height: BAR_HEIGHT, borderRadius: 12, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 12 },
  barDay: { fontSize: TYPE.meta },
  selLabel: { fontFamily: FONT.regular, fontSize: TYPE.meta, marginBottom: 8 },
  tiles: { flexDirection: 'row', gap: 8 },
  noDay: { borderRadius: 16, padding: 16, alignItems: 'center' },
  noDayText: { fontFamily: FONT.regular, fontSize: TYPE.body },
});
