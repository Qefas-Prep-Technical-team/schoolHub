import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle, Platform } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

/**
 * Admin dashboard design system (mobile-app-ui-design skill).
 *
 * - Colour 60/30/10: soft blue-grey base · deep navy text · one blue accent.
 *   Pastel tints are reserved for colour-coding actions and categories.
 * - Type: Lexend only, two weights (Regular / Bold), four sizes (11 / 13 / 16 / 28).
 * - Spacing on the 8-pt grid; cards 24 radius, tiles 16–20, pills fully round.
 * - Depth: soft blue-tinted shadows (never grey/black), no hard borders in light mode.
 */

export const TYPE = { meta: 11, body: 13, title: 16, display: 28 } as const;
export const FONT = { regular: 'Lexend', bold: 'LexendBold' } as const;

export const ACCENT = '#2563EB';
export const HERO_GRADIENT = ['#1E40AF', '#2563EB', '#3B82F6'] as const;

/** Pastel tint + strong tone pairs for colour-coded items. */
export const TINTS = {
  blue: { light: '#E8F0FE', dark: 'rgba(37,99,235,0.22)', tone: '#2563EB' },
  pink: { light: '#FDE7F3', dark: 'rgba(236,72,153,0.2)', tone: '#DB2777' },
  peach: { light: '#FFEEDD', dark: 'rgba(249,115,22,0.2)', tone: '#EA580C' },
  sky: { light: '#E3F2FF', dark: 'rgba(14,165,233,0.2)', tone: '#0284C7' },
  mint: { light: '#E2F8EC', dark: 'rgba(16,185,129,0.2)', tone: '#059669' },
  amber: { light: '#FFF4D6', dark: 'rgba(245,158,11,0.2)', tone: '#D97706' },
  rose: { light: '#FFE4E8', dark: 'rgba(244,63,94,0.2)', tone: '#E11D48' },
} as const;
export type TintName = keyof typeof TINTS;
export const tint = (name: TintName, isDark: boolean) => ({
  bg: isDark ? TINTS[name].dark : TINTS[name].light,
  fg: TINTS[name].tone,
});

export function palette(isDark: boolean) {
  return {
    screen: isDark ? '#0A1020' : '#F3F6FB',
    card: isDark ? '#111A2E' : '#FFFFFF',
    border: isDark ? '#1E2A44' : 'transparent',
    divider: isDark ? '#1E2A44' : '#EEF2F8',
    inset: isDark ? '#16213A' : '#F5F8FD',
    fg: isDark ? '#F1F5FF' : '#0F1B3D',
    body: isDark ? '#C3CDE4' : '#334366',
    muted: isDark ? '#94A3C3' : '#64748B',
    faint: isDark ? '#64748B' : '#94A3B8',
    track: isDark ? '#1E2A44' : '#E8EEF8',
    accent: ACCENT,
    accentSoft: isDark ? 'rgba(37,99,235,0.22)' : '#E8F0FE',
  };
}

/** Soft, blue-tinted elevation — matches the background instead of grey. */
export const softShadow = Platform.select<ViewStyle>({
  ios: { shadowColor: '#1D4ED8', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 16 },
  android: { elevation: 2, shadowColor: '#1D4ED8' },
  default: {},
});

export function DashboardCard({
  isDark,
  children,
  style,
}: {
  isDark: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = palette(isDark);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.border, borderWidth: isDark ? 1 : 0 },
        !isDark && softShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function CardHeader({
  isDark,
  title,
  subtitle,
  actionLabel,
  onAction,
  right,
}: {
  isDark: boolean;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: React.ReactNode;
}) {
  const c = palette(isDark);
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: c.fg }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: c.faint }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={12} style={styles.action}>
          <Text style={styles.actionText}>{actionLabel}</Text>
          <ChevronRight size={14} color={ACCENT} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Pill({ label, color, isDark }: { label: string; color: string; isDark: boolean }) {
  return (
    <View style={[styles.pill, { backgroundColor: isDark ? `${color}33` : `${color}1A` }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Small "value over label" tile — the value is always the loudest thing. */
export function StatTile({
  isDark,
  value,
  label,
  color,
  icon,
}: {
  isDark: boolean;
  value: string | number;
  label: string;
  color?: string;
  icon?: React.ReactNode;
}) {
  const c = palette(isDark);
  return (
    <View style={[styles.tile, { backgroundColor: c.inset }]}>
      <Text style={[styles.tileValue, { color: color ?? c.fg }]} numberOfLines={1}>
        {value}
      </Text>
      <View style={styles.tileLabelRow}>
        {icon}
        <Text style={[styles.tileLabel, { color: c.muted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

export function EmptyState({
  isDark,
  icon,
  title,
  message,
  ctaLabel,
  onCta,
}: {
  isDark: boolean;
  icon: React.ReactNode;
  title: string;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  const c = palette(isDark);
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>{icon}</View>
      <Text style={[styles.emptyTitle, { color: c.body }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: c.faint }]}>{message}</Text>
      {ctaLabel && onCta ? (
        <Pressable
          onPress={onCta}
          style={({ pressed }) => [styles.emptyCta, { backgroundColor: c.accentSoft }, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.actionText}>{ctaLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressBar({ percent, color, isDark }: { percent: number; color: string; isDark: boolean }) {
  const p = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  return (
    <View style={[styles.track, { backgroundColor: palette(isDark).track }]}>
      <View style={[styles.fill, { width: `${p}%`, backgroundColor: color }]} />
    </View>
  );
}

/** Rounded pastel square holding an icon — the reference's category/action glyph. */
export function IconBadge({
  isDark,
  tintName,
  size = 40,
  children,
}: {
  isDark: boolean;
  tintName: TintName;
  size?: number;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.36,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tint(tintName, isDark).bg,
      }}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 20, marginBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  title: { fontFamily: FONT.bold, fontSize: TYPE.title },
  subtitle: { fontFamily: FONT.regular, fontSize: TYPE.body, marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  actionText: { color: ACCENT, fontFamily: FONT.bold, fontSize: TYPE.body },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontFamily: FONT.bold, fontSize: TYPE.meta },
  tile: { flex: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 12 },
  tileValue: { fontFamily: FONT.bold, fontSize: TYPE.title },
  tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tileLabel: { fontFamily: FONT.regular, fontSize: TYPE.meta, flexShrink: 1 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: FONT.bold, fontSize: TYPE.body },
  emptyMessage: { fontFamily: FONT.regular, fontSize: TYPE.meta, textAlign: 'center', lineHeight: 16, paddingHorizontal: 24 },
  emptyCta: { marginTop: 4, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, minHeight: 36, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
