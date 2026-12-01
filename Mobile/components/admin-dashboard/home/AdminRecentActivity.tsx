import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, Zap, Bell, Inbox, Megaphone } from 'lucide-react-native';
import { useNotifications } from '@/lib/api/hooks/useNotifications';
import { PulseSkeleton } from '@/components/ui/PulseSkeleton';
import { DashboardCard, CardHeader, EmptyState, IconBadge, palette, tint, TintName, ACCENT, TYPE, FONT } from './DashboardCard';

function timeAgo(iso?: string): string {
  if (!iso) return '';
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Yesterday';
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function styleFor(priority?: string): { Icon: typeof Bell; tint: TintName; label: string } {
  switch (String(priority || '').toUpperCase()) {
    case 'URGENT':
    case 'HIGH':
      return { Icon: AlertTriangle, tint: 'rose', label: 'Urgent' };
    case 'MEDIUM':
      return { Icon: Zap, tint: 'amber', label: 'Update' };
    default:
      return { Icon: Bell, tint: 'blue', label: 'Info' };
  }
}

/** The reference's "Recent Transactions" list, fed by the latest notifications. */
export function AdminRecentActivity({ isDark }: { isDark: boolean }) {
  const c = palette(isDark);
  const { data, isLoading } = useNotifications({ limit: 5 });
  const items = (Array.isArray(data) ? data : []).slice(0, 5);

  if (isLoading && items.length === 0) return <PulseSkeleton height={240} style={styles.skeleton} />;

  return (
    <DashboardCard isDark={isDark}>
      <CardHeader
        isDark={isDark}
        title="Recent activity"
        subtitle="Alerts & school updates"
        actionLabel="See all"
        onAction={() => router.push('/notifications')}
      />

      {items.length === 0 ? (
        <EmptyState
          isDark={isDark}
          icon={<Inbox size={20} color={ACCENT} />}
          title="You're all caught up"
          message="New alerts, approvals and announcements will show up here."
          ctaLabel="Send an announcement"
          onCta={() => router.push('/admin-messages' as any)}
        />
      ) : (
        items.map((n: any, i: number) => {
          const s = styleFor(n?.priority);
          return (
            <Pressable
              key={n?.id ?? i}
              onPress={() => router.push('/notifications')}
              style={({ pressed }) => [styles.row, i < items.length - 1 && { marginBottom: 16 }, pressed && { opacity: 0.7 }]}
            >
              <IconBadge isDark={isDark} tintName={s.tint} size={44}>
                <s.Icon size={20} color={tint(s.tint, isDark).fg} />
              </IconBadge>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: c.fg }]} numberOfLines={1}>
                  {n?.title || 'Notification'}
                </Text>
                <Text style={[styles.meta, { color: c.faint }]} numberOfLines={1}>
                  {n?.message || s.label}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={[styles.time, { color: c.faint }]}>{timeAgo(n?.createdAt)}</Text>
                {!n?.isRead ? <View style={styles.unread} /> : null}
              </View>
            </Pressable>
          );
        })
      )}

      {items.length > 0 ? (
        <Pressable
          onPress={() => router.push('/admin-messages' as any)}
          style={({ pressed }) => [styles.compose, { backgroundColor: c.accentSoft }, pressed && { opacity: 0.8 }]}
        >
          <Megaphone size={16} color={ACCENT} />
          <Text style={styles.composeText}>New announcement</Text>
        </Pressable>
      ) : null}
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  skeleton: { marginHorizontal: 0, marginBottom: 24, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  title: { fontFamily: FONT.bold, fontSize: TYPE.body },
  meta: { fontFamily: FONT.regular, fontSize: TYPE.meta, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: 4 },
  time: { fontFamily: FONT.regular, fontSize: TYPE.meta },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: ACCENT },
  compose: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, minHeight: 44, marginTop: 16 },
  composeText: { color: ACCENT, fontFamily: FONT.bold, fontSize: TYPE.body },
});
