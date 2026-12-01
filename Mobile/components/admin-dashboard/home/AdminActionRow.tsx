import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { UserPlus, School, Megaphone, CalendarDays, ChevronRight, ArrowUpRight } from 'lucide-react-native';
import { palette, softShadow, tint, TintName, ACCENT, TYPE, FONT } from './DashboardCard';

/**
 * Quick actions — the four most frequent admin tasks as roomy 2×2 cards right under the hero
 * (thumb-reachable). Each card: tinted icon, action name, one-line hint. "All actions" opens the rest.
 */
const ACTIONS: { label: string; hint: string; Icon: typeof UserPlus; tint: TintName; route: string }[] = [
  { label: 'Add student', hint: 'Enrol a new learner', Icon: UserPlus, tint: 'blue', route: '/admin-add-student' },
  { label: 'New class', hint: 'Create a classroom', Icon: School, tint: 'mint', route: '/admin-add-class' },
  { label: 'Announce', hint: 'Message the school', Icon: Megaphone, tint: 'peach', route: '/admin-messages' },
  { label: 'Calendar', hint: 'Terms & events', Icon: CalendarDays, tint: 'pink', route: '/admin-calendar' },
];

export function AdminActionRow({ isDark }: { isDark: boolean }) {
  const c = palette(isDark);
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.fg }]}>Quick actions</Text>
        <Pressable onPress={() => router.push('/admin-quick-actions' as any)} hitSlop={12} style={styles.link}>
          <Text style={styles.linkText}>All actions</Text>
          <ChevronRight size={14} color={ACCENT} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {ACTIONS.map(({ label, hint, Icon, tint: t, route }) => {
          const { bg, fg } = tint(t, isDark);
          return (
            <Pressable
              key={label}
              onPress={() => router.push(route as any)}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: c.card, borderColor: c.border, borderWidth: isDark ? 1 : 0 },
                !isDark && softShadow,
                pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${label}. ${hint}`}
            >
              <View style={styles.cardTop}>
                <View style={[styles.icon, { backgroundColor: bg }]}>
                  <Icon size={22} color={fg} strokeWidth={2} />
                </View>
                <ArrowUpRight size={16} color={c.faint} />
              </View>
              <Text style={[styles.label, { color: c.fg }]} numberOfLines={1}>
                {label}
              </Text>
              <Text style={[styles.hint, { color: c.muted }]} numberOfLines={1}>
                {hint}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, paddingHorizontal: 4 },
  title: { fontFamily: FONT.bold, fontSize: TYPE.title },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  linkText: { color: ACCENT, fontFamily: FONT.bold, fontSize: TYPE.body },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  card: { width: '47.8%', borderRadius: 20, padding: 20, minHeight: 136 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONT.bold, fontSize: TYPE.body },
  hint: { fontFamily: FONT.regular, fontSize: TYPE.meta, marginTop: 4 },
});
