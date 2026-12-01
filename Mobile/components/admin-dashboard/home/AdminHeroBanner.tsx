import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, FileText, Megaphone, Award, Building2 } from 'lucide-react-native';

interface Props {
  schoolName: string;
  currentTerm: string;
  currentSession: string;
  analysis?: {
    averageScore?: number;
    totalAssessments?: number;
    letterGrade?: string;
    insight?: string;
  } | null;
  onOpenWeeklyReport: () => void;
  onOpenAnnouncement: () => void;
}

/** Mobile version of the web AdminHeroBanner: term pill, welcome, AI briefing, two actions. */
export function AdminHeroBanner({
  schoolName,
  currentTerm,
  currentSession,
  analysis,
  onOpenWeeklyReport,
  onOpenAnnouncement,
}: Props) {
  const avg = Number.isFinite(Number(analysis?.averageScore)) ? Math.round(Number(analysis?.averageScore)) : 0;
  const letter = analysis?.letterGrade && analysis.letterGrade !== 'N/A' ? analysis.letterGrade : 'A';
  const totalAssessments = Number(analysis?.totalAssessments) || 0;
  const insight = analysis?.insight
    ? analysis.insight.replace(/\s+/g, ' ').trim()
    : 'System running smoothly. All services and departments are operating optimally.';

  // Live dot — native-driver pulse
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.shadow}>
      <LinearGradient
        colors={['#0f172a', '#1e1b4b', '#020617']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        {/* Ambient glows */}
        <View style={[styles.glow, { top: -90, right: -90, backgroundColor: 'rgba(99,102,241,0.22)' }]} />
        <View style={[styles.glow, { bottom: -100, left: -90, backgroundColor: 'rgba(37,99,235,0.2)' }]} />

        {/* Meta row */}
        <View style={styles.metaRow}>
          <View style={styles.termPill}>
            <Animated.View style={[styles.liveDot, { opacity: pulse }]} />
            <Text style={styles.termText} numberOfLines={1}>
              {currentTerm} • {currentSession}
            </Text>
          </View>
          {totalAssessments > 0 && (
            <View style={styles.masteryPill}>
              <Award size={12} color="#fcd34d" />
              <Text style={styles.masteryText}>
                {letter} · {avg}%
              </Text>
            </View>
          )}
        </View>

        {/* Welcome */}
        <View style={styles.schoolRow}>
          <Building2 size={13} color="#a5b4fc" />
          <Text style={styles.schoolName} numberOfLines={1}>
            {schoolName.toUpperCase()}
          </Text>
        </View>
        <Text style={styles.welcome}>Welcome back</Text>

        {/* Briefing */}
        <View style={styles.briefing}>
          <View style={styles.briefingIcon}>
            <Sparkles size={15} color="#fcd34d" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.briefingTitle}>Executive Academic Briefing</Text>
            <Text style={styles.briefingText} numberOfLines={4}>
              {insight}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Pressable
            onPress={onOpenWeeklyReport}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <FileText size={15} color="#4f46e5" />
            <Text style={styles.primaryBtnText}>Weekly Report</Text>
          </Pressable>
          <Pressable
            onPress={onOpenAnnouncement}
            style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
          >
            <Megaphone size={15} color="#34d399" />
            <Text style={styles.ghostBtnText}>Announce</Text>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 28,
    marginBottom: 16,
    shadowColor: '#1e1b4b',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  card: {
    borderRadius: 28,
    padding: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.25)',
  },
  glow: { position: 'absolute', width: 240, height: 240, borderRadius: 120 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  termPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexShrink: 1,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34d399' },
  termText: { color: '#fff', fontFamily: 'LexendBold', fontSize: 11, letterSpacing: 0.3, flexShrink: 1 },
  masteryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(99,102,241,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(129,140,248,0.3)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  masteryText: { color: '#c7d2fe', fontFamily: 'LexendBold', fontSize: 11 },
  schoolRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  schoolName: { color: 'rgba(165,180,252,0.95)', fontFamily: 'LexendBold', fontSize: 11, letterSpacing: 1, flexShrink: 1 },
  welcome: { color: '#fff', fontFamily: 'LexendBold', fontSize: 28, letterSpacing: -0.6, marginBottom: 16 },
  briefing: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 16,
  },
  briefingIcon: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: 'rgba(99,102,241,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(129,140,248,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  briefingTitle: { color: 'rgba(255,255,255,0.92)', fontFamily: 'LexendBold', fontSize: 13, marginBottom: 4 },
  briefingText: { color: '#cbd5e1', fontFamily: 'Lexend', fontSize: 13, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingVertical: 12,
  },
  primaryBtnText: { color: '#0f172a', fontFamily: 'LexendBold', fontSize: 13 },
  ghostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingVertical: 12,
  },
  ghostBtnText: { color: '#fff', fontFamily: 'LexendBold', fontSize: 13 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
