import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { ClipboardList, CalendarCheck, Bell, ChevronRight } from 'lucide-react-native';
import { useMyTodayAttendance } from '@/lib/api/hooks/useSchool';

/**
 * "Today at a glance" — on web this repeats the stat totals; on mobile those are already
 * in the stat grid, so this card shows today's live numbers instead.
 */
export function AdminTodayGlance({
  activeExams,
  unreadCount,
  isDark,
}: {
  activeExams?: number;
  unreadCount?: number;
  isDark: boolean;
}) {
  const today = new Date().toISOString().split('T')[0];
  // Same query key as TodayAttendanceChart — no extra request
  const { data: classes = [] } = useMyTodayAttendance(today);

  const attendance = useMemo(() => {
    let present = 0;
    let total = 0;
    for (const c of Array.isArray(classes) ? classes : []) {
      present += Number(c?.present) || 0;
      total += Number(c?.total) || 0;
    }
    return { rate: total > 0 ? Math.round((present / total) * 100) : null, marked: total };
  }, [classes]);

  const rows = [
    {
      label: "Today's attendance",
      value: attendance.rate === null ? '—' : `${attendance.rate}%`,
      sub: attendance.rate === null ? 'Not marked yet' : `${attendance.marked} records`,
      Icon: CalendarCheck,
      color: '#10b981',
      route: '/(admin-tabs)/classes',
    },
    {
      label: 'Active exams',
      value: (Number(activeExams) || 0).toLocaleString(),
      sub: 'Scheduled & running',
      Icon: ClipboardList,
      color: '#6366f1',
      route: '/(admin-tabs)/exams',
    },
    {
      label: 'Unread alerts',
      value: (Number(unreadCount) || 0).toLocaleString(),
      sub: 'Notifications',
      Icon: Bell,
      color: '#f59e0b',
      route: '/notifications',
    },
  ];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: isDark ? '#1e293b' : '#eef2f7' },
      ]}
    >
      <Text style={[styles.title, { color: isDark ? '#f8fafc' : '#0f172a' }]}>Today at a glance</Text>
      <Text style={[styles.subtitle, { color: isDark ? '#64748b' : '#94a3b8' }]}>Live operations summary</Text>

      {rows.map(({ label, value, sub, Icon, color, route }, i) => (
        <Pressable
          key={label}
          onPress={() => router.push(route as any)}
          style={({ pressed }) => [
            styles.row,
            i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? '#1e293b' : '#f1f5f9' },
            pressed && { opacity: 0.7 },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${color}1f` }]}>
            <Icon size={16} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowLabel, { color: isDark ? '#e2e8f0' : '#334155' }]}>{label}</Text>
            <Text style={[styles.rowSub, { color: isDark ? '#64748b' : '#94a3b8' }]}>{sub}</Text>
          </View>
          <Text style={[styles.rowValue, { color: isDark ? '#f8fafc' : '#0f172a' }]}>{value}</Text>
          <ChevronRight size={16} color={isDark ? '#475569' : '#cbd5e1'} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 16, marginBottom: 16 },
  title: { fontFamily: 'LexendBold', fontSize: 16 },
  subtitle: { fontFamily: 'Lexend', fontSize: 13, marginTop: 2, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  iconWrap: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontFamily: 'LexendBold', fontSize: 13 },
  rowSub: { fontFamily: 'Lexend', fontSize: 11, marginTop: 1 },
  rowValue: { fontFamily: 'LexendBold', fontSize: 16, marginRight: 2 },
});
