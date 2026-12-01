import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Users, GraduationCap, School, BookOpen } from 'lucide-react-native';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';

type Stats = { students?: number; teachers?: number; classes?: number; subjects?: number } | null | undefined;

/** Mobile version of the web AdminStatsGrid — four tappable stat cards in a 2×2 grid. */
export function AdminStatsGrid({ stats, isLoading, isDark }: { stats: Stats; isLoading?: boolean; isDark: boolean }) {
  const items = [
    { label: 'Students', value: stats?.students, badge: 'Active', hint: 'enrolled', Icon: Users, color: '#2563eb', tint: isDark ? 'rgba(37,99,235,0.18)' : '#eff6ff', route: '/(admin-tabs)/students' },
    { label: 'Teachers', value: stats?.teachers, badge: 'Verified', hint: 'faculty', Icon: GraduationCap, color: '#059669', tint: isDark ? 'rgba(5,150,105,0.18)' : '#ecfdf5', route: '/(admin-tabs)/teachers' },
    { label: 'Classes', value: stats?.classes, badge: 'Active', hint: 'classrooms', Icon: School, color: '#d97706', tint: isDark ? 'rgba(217,119,6,0.18)' : '#fffbeb', route: '/(admin-tabs)/classes' },
    { label: 'Subjects', value: stats?.subjects, badge: 'Curriculum', hint: 'registered', Icon: BookOpen, color: '#7c3aed', tint: isDark ? 'rgba(124,58,237,0.18)' : '#f5f3ff', route: '/(admin-tabs)/classes' },
  ];

  if (isLoading && !stats) {
    return (
      <View style={styles.grid}>
        {items.map((i) => (
          <PulseSkeleton key={i.label} height={124} style={styles.skeleton} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {items.map(({ label, value, badge, hint, Icon, color, tint, route }) => (
        <Pressable
          key={label}
          onPress={() => router.push(route as any)}
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: isDark ? '#1e293b' : '#eef2f7',
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
        >
          <View style={styles.top}>
            <Text style={[styles.label, { color: isDark ? '#94a3b8' : '#64748b' }]}>Total {label}</Text>
            <View style={[styles.iconWrap, { backgroundColor: tint }]}>
              <Icon size={15} color={color} />
            </View>
          </View>
          <Text style={[styles.value, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
            {(Number(value) || 0).toLocaleString()}
          </Text>
          <View style={styles.footer}>
            <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : '#ecfdf5' }]}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
            <Text style={[styles.hint, { color: isDark ? '#64748b' : '#94a3b8' }]} numberOfLines={1}>
              {hint}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 16 },
  skeleton: { width: '48.5%', marginHorizontal: 0, marginBottom: 0, borderRadius: 24 },
  card: { width: '48.5%', borderRadius: 24, borderWidth: 1, padding: 16 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  label: { fontFamily: 'Lexend', fontSize: 13, flexShrink: 1 },
  iconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: 'LexendBold', fontSize: 28, letterSpacing: -0.8, marginBottom: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: '#059669', fontFamily: 'LexendBold', fontSize: 11 },
  hint: { fontFamily: 'Lexend', fontSize: 11, flexShrink: 1 },
});
