/**
 * Full Terms of Service / Privacy Policy viewer — same content and structure as
 * the web pages (frontend/src/app/terms, frontend/src/app/privacy): badge,
 * title, subtitle, last-updated/version, summary, table of contents, numbered
 * sections and footer. Content comes from lib/legal/legalContent.ts, which is
 * generated from the web source.
 */
import React, { useRef } from 'react';
import { Modal, View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { X } from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import {
  PRIVACY_META,
  PRIVACY_SECTIONS,
  TERMS_META,
  TERMS_SECTIONS,
  type LegalBlock,
  type LegalSpan,
} from '@/lib/legal/legalContent';
import { WEB_URL } from '@/lib/config';

export type LegalDocumentKind = 'terms' | 'privacy';

interface Props {
  document: LegalDocumentKind | null;
  onClose: () => void;
}

const INDIGO = '#4f46e5';

export function LegalDocumentModal({ document, onClose }: Props) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const bodyY = useRef(0);

  const meta = document === 'privacy' ? PRIVACY_META : TERMS_META;
  const sections = document === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  const c = {
    bg: isDark ? '#020617' : '#f8fafc',
    card: isDark ? 'rgba(15,23,42,0.6)' : '#ffffff',
    border: isDark ? 'rgba(30,41,59,0.6)' : '#e2e8f0',
    heading: isDark ? '#ffffff' : '#0f172a',
    body: isDark ? '#94a3b8' : '#475569',
    muted: isDark ? '#64748b' : '#94a3b8',
    accent: isDark ? '#818cf8' : INDIGO,
  };

  const openWeb = (path: string) => {
    WebBrowser.openBrowserAsync(`${WEB_URL}${path}`).catch(() => {});
  };

  const renderSpans = (spans: LegalSpan[]) =>
    spans.map((sp, i) => (
      <Text
        key={i}
        onPress={sp.href ? () => openWeb(sp.href!) : undefined}
        style={
          sp.href
            ? { fontFamily: 'LexendBold', color: isDark ? '#34d399' : '#059669', textDecorationLine: 'underline' }
            : sp.bold
              ? { fontFamily: 'LexendBold', color: c.heading }
              : undefined
        }
      >
        {sp.text}
      </Text>
    ));

  const renderBlock = (block: LegalBlock, i: number) => {
    if (block.type === 'p') {
      return (
        <Text key={i} style={[styles.body, { color: c.body }]}>
          {renderSpans(block.spans)}
        </Text>
      );
    }
    return (
      <View key={i} style={{ gap: 8 }}>
        {block.items.map((item, j) => (
          <View key={j} style={styles.bulletRow}>
            <Text style={[styles.bullet, { color: c.accent }]}>•</Text>
            <Text style={[styles.body, { color: c.body, flex: 1 }]}>{renderSpans(item)}</Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <Modal visible={document !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
        <View style={[styles.topBar, { borderBottomColor: c.border }]}>
          <Text style={[styles.topTitle, { color: c.heading }]} numberOfLines={1}>
            {meta.title}
          </Text>
          <Pressable onPress={onClose} hitSlop={10} style={[styles.closeBtn, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]} accessibilityLabel="Close">
            <X size={18} color={c.body} />
          </Pressable>
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.badge, { backgroundColor: c.accent + '1a' }]}>
              <Text style={[styles.badgeText, { color: c.accent }]}>{meta.badge}</Text>
            </View>
            <Text style={[styles.title, { color: c.heading }]}>{meta.title}</Text>
            <Text style={[styles.subtitle, { color: c.body }]}>{meta.subtitle}</Text>
            <Text style={[styles.metaLine, { color: c.muted }]}>
              Last Updated: {meta.lastUpdated}  •  {meta.version}
            </Text>
          </View>

          {/* Table of contents */}
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[styles.tocTitle, { color: c.muted }]}>Table of Contents</Text>
            {sections.map((s) => (
              <Pressable
                key={s.id}
                onPress={() =>
                  scrollRef.current?.scrollTo({ y: Math.max(0, bodyY.current + (offsets.current[s.id] ?? 0) - 12), animated: true })
                }
                style={styles.tocItem}
              >
                <Text style={[styles.tocText, { color: c.body }]}>{s.title}</Text>
              </Pressable>
            ))}
          </View>

          {/* Body */}
          <View
            onLayout={(e) => {
              bodyY.current = e.nativeEvent.layout.y;
            }}
            style={[styles.card, { backgroundColor: c.card, borderColor: c.border, gap: 0 }]}
          >
            <View style={[styles.summary, { borderLeftColor: INDIGO, backgroundColor: isDark ? 'rgba(15,23,42,0.5)' : '#f8fafc' }]}>
              <Text style={[styles.summaryText, { color: c.body }]}>{meta.summary}</Text>
            </View>

            {sections.map((s, idx) => (
              <View
                key={s.id}
                onLayout={(e) => {
                  offsets.current[s.id] = e.nativeEvent.layout.y;
                }}
                style={[styles.section, idx > 0 && { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 24 }]}
              >
                <Text style={[styles.sectionTitle, { color: c.heading }]}>{s.title}</Text>
                <View style={{ gap: 12 }}>{s.blocks.map(renderBlock)}</View>
              </View>
            ))}

            <View style={[styles.footer, { borderTopColor: c.border }]}>
              <Pressable onPress={() => openWeb('/contact')}>
                <Text style={[styles.supportLink, { color: c.accent }]}>{meta.supportLabel}</Text>
              </Pressable>
              <Text style={[styles.footerText, { color: c.muted }]}>
                © {new Date().getFullYear()} {meta.footerNote}
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1 },
  topTitle: { fontFamily: 'LexendBold', fontSize: 16, flex: 1, marginRight: 12 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 40, gap: 16 },
  header: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 14 },
  badgeText: { fontFamily: 'LexendBlack', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontFamily: 'LexendBlack', fontSize: 30, letterSpacing: -0.8, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontFamily: 'Lexend', fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 12 },
  metaLine: { fontFamily: 'LexendBold', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 24, padding: 20 },
  tocTitle: { fontFamily: 'LexendBlack', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 },
  tocItem: { paddingVertical: 7 },
  tocText: { fontFamily: 'LexendBold', fontSize: 13 },
  summary: { borderLeftWidth: 4, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 28 },
  summaryText: { fontFamily: 'LexendBold', fontSize: 14, lineHeight: 22 },
  section: { marginBottom: 24 },
  sectionTitle: { fontFamily: 'LexendBlack', fontSize: 19, letterSpacing: -0.3, marginBottom: 12 },
  body: { fontFamily: 'Lexend', fontSize: 14, lineHeight: 23 },
  bulletRow: { flexDirection: 'row', gap: 10, paddingLeft: 4 },
  bullet: { fontFamily: 'LexendBold', fontSize: 14, lineHeight: 23 },
  footer: { borderTopWidth: 1, paddingTop: 20, alignItems: 'center', gap: 10 },
  supportLink: { fontFamily: 'LexendBold', fontSize: 13 },
  footerText: { fontFamily: 'Lexend', fontSize: 11, lineHeight: 17, textAlign: 'center' },
});
