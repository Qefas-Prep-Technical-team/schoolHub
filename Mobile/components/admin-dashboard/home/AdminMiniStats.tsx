import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { GraduationCap, School, BookOpen, ClipboardList } from 'lucide-react-native';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { palette, softShadow, tint, TintName, TYPE, FONT } from './DashboardCard';

type Stats = { teachers?: number; classes?: number; subjects?: number; exams?: number } | null | undefined;

/** The fitness reference's "Step to walk / Drink water" tiles: label + pastel icon, then value + unit. */
export function AdminMiniStats({ stats, isLoading, isDark }: { stats: Stats; isLoading?: boolean; isDark: boolean }) {
  const c = palette(isDark);
  const items: { label: string; value?: number; unit: string; Icon: typeof School; tint: TintName; route: string }[] = [
    { label: 'Teaching staff', value: stats?.teachers, unit: 'teachers', Icon: GraduationCap, tint: 'mint', route: '/(admin-tabs)/teachers' },
    { label: 'Classrooms', value: stats?.classes, unit: 'classes', Icon: School, tint: 'peach', route: '/(admin-tabs)/classes' },
    { label: 'Curriculum', value: stats?.subjects, unit: 'subjects', Icon: BookOpen, tint: 'sky', route: '/(admin-tabs)/classes' },
    { label: 'Assessments', value: stats?.exams, unit: 'active exams', Icon: ClipboardList, tint: 'pink', route: '/(admin-tabs)/exams' },
  ];

  if (isLoading && !stats) {
    return (
      <View style={styles.grid}>
        {items.map((i) => (
          <PulseSkeleton key={i.label} height={112} style={styles.skeleton} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {items.map(({ label, value, unit, Icon, tint: t, route }) => {
        const { bg, fg } = tint(t, isDark);
        return (
          <Pressable
            key={label}
            onPress={() => router.push(route as any)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: c.card, borderColor: c.border, borderWidth: isDark ? 1 : 0 },
              !isDark && softShadow,
              pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
            ]}
          >
            <View style={styles.top}>
              <Text style={[styles.label, { color: c.muted }]} numberOfLines={2}>
                {label}
              </Text>
              <View style={[styles.icon, { backgroundColor: bg }]}>
                <Icon size={16} color={fg} />
              </View>
            </View>
            <Text style={styles.valueRow} numberOfLines={1}>
              <Text style={[styles.value, { color: c.fg }]}>{(Number(value) || 0).toLocaleString()}</Text>
              <Text style={[styles.unit, { color: c.faint }]}> {unit}</Text>
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16, marginBottom: 32 },
  skeleton: { width: '47.8%', marginHorizontal: 0, marginBottom: 0, borderRadius: 20 },
  card: { width: '47.8%', borderRadius: 20, padding: 20, minHeight: 128, justifyContent: 'space-between' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  label: { fontFamily: FONT.regular, fontSize: TYPE.body, flex: 1 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  valueRow: { marginTop: 16 },
  value: { fontFamily: FONT.bold, fontSize: TYPE.display, letterSpacing: -0.8 },
  unit: { fontFamily: FONT.regular, fontSize: TYPE.body },
});
