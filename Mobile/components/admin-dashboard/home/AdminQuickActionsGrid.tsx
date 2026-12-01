import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import {
  UserPlus,
  School,
  Megaphone,
  Users,
  FileText,
  CalendarDays,
  CreditCard,
  Settings,
} from 'lucide-react-native';

/** Mobile version of the web QuickActions — 4×2 icon grid, every tile goes to a real screen. */
const ACTIONS = [
  { label: 'Add Student', Icon: UserPlus, color: '#2563eb', route: '/admin-add-student' },
  { label: 'New Class', Icon: School, color: '#7c3aed', route: '/admin-add-class' },
  { label: 'Announce', Icon: Megaphone, color: '#059669', route: '/admin-messages' },
  { label: 'Staff', Icon: Users, color: '#d97706', route: '/(admin-tabs)/teachers' },
  { label: 'Exams', Icon: FileText, color: '#0891b2', route: '/(admin-tabs)/exams' },
  { label: 'Calendar', Icon: CalendarDays, color: '#db2777', route: '/admin-calendar' },
  { label: 'Billing', Icon: CreditCard, color: '#16a34a', route: '/admin-subscription' },
  { label: 'Settings', Icon: Settings, color: '#64748b', route: '/admin-settings' },
] as const;

export function AdminQuickActionsGrid({ isDark }: { isDark: boolean }) {
  return (
    <View
      style={[styles.card, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: isDark ? '#1e293b' : '#eef2f7' }]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: isDark ? '#f8fafc' : '#0f172a' }]}>Quick actions</Text>
        <Pressable onPress={() => router.push('/admin-quick-actions' as any)} hitSlop={8}>
          <Text style={styles.more}>All actions</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {ACTIONS.map(({ label, Icon, color, route }) => (
          <Pressable
            key={label}
            onPress={() => router.push(route as any)}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: isDark ? `${color}26` : `${color}14` }]}>
              <Icon size={20} color={color} />
            </View>
            <Text style={[styles.label, { color: isDark ? '#cbd5e1' : '#334155' }]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 16, marginBottom: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontFamily: 'LexendBold', fontSize: 16 },
  more: { color: '#4f46e5', fontFamily: 'LexendBold', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  tile: { width: '25%', alignItems: 'center', gap: 8 },
  iconWrap: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: 'Lexend', fontSize: 11 },
});
