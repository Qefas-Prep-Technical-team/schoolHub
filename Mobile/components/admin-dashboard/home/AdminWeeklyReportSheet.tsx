import React, { useMemo } from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Share2, TrendingUp, TrendingDown, Award } from 'lucide-react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  isDark: boolean;
  schoolName: string;
  currentTerm: string;
  currentSession: string;
  stats?: { students?: number; teachers?: number; classes?: number; subjects?: number; exams?: number } | null;
  analysis?: { averageScore?: number; totalAssessments?: number; letterGrade?: string; subjectBreakdown?: { name: string; average: number }[] } | null;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Mobile version of the web AdminWeeklyReportModal — a bottom sheet summary that can be shared. */
export function AdminWeeklyReportSheet({ visible, onClose, isDark, schoolName, currentTerm, currentSession, stats, analysis }: Props) {
  const insets = useSafeAreaInsets();

  const { best, weakest } = useMemo(() => {
    const list = [...(analysis?.subjectBreakdown ?? [])]
      .filter((s) => s && s.name)
      .sort((a, b) => num(b.average) - num(a.average));
    return { best: list[0], weakest: list.length > 1 ? list[list.length - 1] : undefined };
  }, [analysis]);

  const avg = Math.round(num(analysis?.averageScore));
  const rows = [
    { label: 'Students', value: num(stats?.students) },
    { label: 'Teachers', value: num(stats?.teachers) },
    { label: 'Classes', value: num(stats?.classes) },
    { label: 'Subjects', value: num(stats?.subjects) },
    { label: 'Active exams', value: num(stats?.exams) },
    { label: 'Assessments', value: num(analysis?.totalAssessments) },
  ];

  const share = () => {
    const lines = [
      `${schoolName} — Weekly Report`,
      `${currentTerm} • ${currentSession}`,
      '',
      ...rows.map((r) => `${r.label}: ${r.value.toLocaleString()}`),
      `School average: ${avg}%`,
      best ? `Strongest subject: ${best.name} (${Math.round(num(best.average))}%)` : '',
      weakest ? `Needs attention: ${weakest.name} (${Math.round(num(weakest.average))}%)` : '',
    ].filter(Boolean);
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  const fg = isDark ? '#f8fafc' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const line = isDark ? '#1e293b' : '#f1f5f9';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: isDark ? '#0b1220' : '#ffffff', paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.handle, { backgroundColor: isDark ? '#334155' : '#e2e8f0' }]} />
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: fg }]}>Weekly report</Text>
            <Text style={[styles.meta, { color: muted }]} numberOfLines={1}>
              {schoolName} · {currentTerm} • {currentSession}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8} style={[styles.iconBtn, { backgroundColor: line }]}>
            <X size={18} color={fg} />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.avgCard, { backgroundColor: isDark ? 'rgba(37,99,235,0.15)' : '#eef2ff' }]}>
            <Award size={20} color="#2563EB" />
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: muted }]}>School average</Text>
              <Text style={[styles.big, { color: fg }]}>{avg}%</Text>
            </View>
            {analysis?.letterGrade && analysis.letterGrade !== 'N/A' ? (
              <Text style={[styles.grade]}>{analysis.letterGrade}</Text>
            ) : null}
          </View>

          <View style={styles.grid}>
            {rows.map((r) => (
              <View key={r.label} style={[styles.cell, { borderColor: line }]}>
                <Text style={[styles.cellValue, { color: fg }]}>{r.value.toLocaleString()}</Text>
                <Text style={[styles.meta, { color: muted }]}>{r.label}</Text>
              </View>
            ))}
          </View>

          {best && (
            <View style={[styles.subjectRow, { borderColor: line }]}>
              <TrendingUp size={18} color="#10b981" />
              <Text style={[styles.subjectLabel, { color: muted }]}>Strongest</Text>
              <Text style={[styles.subjectName, { color: fg }]} numberOfLines={1}>{best.name}</Text>
              <Text style={[styles.subjectValue, { color: '#10b981' }]}>{Math.round(num(best.average))}%</Text>
            </View>
          )}
          {weakest && (
            <View style={[styles.subjectRow, { borderColor: line }]}>
              <TrendingDown size={18} color="#f43f5e" />
              <Text style={[styles.subjectLabel, { color: muted }]}>Needs focus</Text>
              <Text style={[styles.subjectName, { color: fg }]} numberOfLines={1}>{weakest.name}</Text>
              <Text style={[styles.subjectValue, { color: '#f43f5e' }]}>{Math.round(num(weakest.average))}%</Text>
            </View>
          )}
        </ScrollView>

        <Pressable onPress={share} style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.85 }]}>
          <Share2 size={16} color="#fff" />
          <Text style={styles.shareText}>Share report</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.55)' },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 8, maxHeight: '85%' },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  title: { fontFamily: 'LexendBold', fontSize: 16 },
  meta: { fontFamily: 'Lexend', fontSize: 11, marginTop: 2 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avgCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 20, marginBottom: 16 },
  big: { fontFamily: 'LexendBold', fontSize: 28, letterSpacing: -0.8 },
  grade: { fontFamily: 'LexendBold', fontSize: 28, color: '#2563EB' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginBottom: 16 },
  cell: { width: '31.5%', borderWidth: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
  cellValue: { fontFamily: 'LexendBold', fontSize: 16 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 8 },
  subjectLabel: { fontFamily: 'Lexend', fontSize: 11, width: 72 },
  subjectName: { fontFamily: 'LexendBold', fontSize: 13, flex: 1 },
  subjectValue: { fontFamily: 'LexendBold', fontSize: 13 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563EB', borderRadius: 999, paddingVertical: 16, marginTop: 8 },
  shareText: { color: '#fff', fontFamily: 'LexendBold', fontSize: 13 },
});
