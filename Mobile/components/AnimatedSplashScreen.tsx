import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  interpolate,
  Extrapolation,
  Easing,
  runOnJS,
  useReducedMotion,
  SharedValue,
} from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';

/**
 * Intro: slanted squares tile the screen from the outer edges inward, each new ring
 * landing on top of the last, until they reach the middle. The stack then collapses
 * into the centre and the logo appears and pulses until the app is ready.
 */

const COLUMNS = 6;
const TILT = '-14deg';
const BUILD_MS = 1500; // edges → middle
const COLLAPSE_MS = 550; // squares fold into the centre
const LOGO_IN_MS = 450;
const MIN_LOGO_MS = 500; // let the logo be seen before fading out

const LIGHT_COLORS = ['#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'];
const DARK_COLORS = ['#0b1f3f', '#0f2c5c', '#153c7a', '#1d4ed8', '#2563eb', '#3b82f6'];

type Tile = { key: string; x: number; y: number; rank: number; color: string };

export function AnimatedSplashScreen({ isAppReady, onFinish }: { isAppReady: boolean; onFinish: () => void }) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();

  const build = useSharedValue(0); // 0 → 1 : tiles land, outer first
  const collapse = useSharedValue(0); // 0 → 1 : tiles fold into the centre
  const logoIn = useSharedValue(0);
  const pulse = useSharedValue(1);
  const opacity = useSharedValue(1);
  const [introDone, setIntroDone] = useState(false);

  // Grid of tiles, ranked from farthest to nearest the centre (0 = outermost, 1 = centre)
  const { tiles, size } = useMemo(() => {
    const cell = width / COLUMNS;
    const rows = Math.ceil(height / cell) + 1;
    const cx = width / 2;
    const cy = height / 2;
    const palette = isDark ? DARK_COLORS : LIGHT_COLORS;
    const cells: { key: string; x: number; y: number; d: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        const x = c * cell + cell / 2;
        const y = r * cell; // first row straddles the top edge so slanted corners fill it
        cells.push({ key: `${r}-${c}`, x, y, d: Math.hypot(x - cx, y - cy) });
      }
    }
    const maxD = Math.max(1, ...cells.map((t) => t.d));
    const list: Tile[] = cells.map(({ key, x, y, d }) => {
      const rank = 1 - d / maxD;
      return { key, x, y, rank, color: palette[Math.min(palette.length - 1, Math.floor(rank * palette.length))] };
    });
    // Render outer first so inner tiles sit on top — the "stacking" look
    list.sort((a, b) => a.rank - b.rank);
    return { tiles: list, size: cell * 1.12 };
  }, [width, height, isDark]);

  // Take over from the native splash straight away so the intro is visible
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Intro timeline
  useEffect(() => {
    const startPulse = () => {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    };

    if (reduceMotion) {
      logoIn.value = 1;
      setIntroDone(true);
      return;
    }

    build.value = withTiming(1, { duration: BUILD_MS, easing: Easing.out(Easing.quad) });
    collapse.value = withDelay(
      BUILD_MS + 150,
      withTiming(1, { duration: COLLAPSE_MS, easing: Easing.in(Easing.cubic) })
    );
    logoIn.value = withDelay(
      BUILD_MS + 150 + COLLAPSE_MS * 0.6,
      withTiming(1, { duration: LOGO_IN_MS, easing: Easing.out(Easing.back(1.6)) }, (finished) => {
        if (finished) runOnJS(startPulse)();
      })
    );
    const t = setTimeout(() => setIntroDone(true), BUILD_MS + 150 + COLLAPSE_MS + LOGO_IN_MS + MIN_LOGO_MS);
    return () => clearTimeout(t);
  }, [reduceMotion, build, collapse, logoIn, pulse]);

  // Fade out only once the intro has played AND the app is ready
  useEffect(() => {
    if (!introDone || !isAppReady) return;
    opacity.value = withTiming(0, { duration: 400 }, (finished) => {
      if (finished) runOnJS(onFinish)();
    });
  }, [introDone, isAppReady, opacity, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoIn.value,
    transform: [{ scale: interpolate(logoIn.value, [0, 1], [0.4, 1]) * pulse.value }],
  }));

  const backgroundColor = isDark ? '#020617' : '#ffffff';

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, containerStyle, { backgroundColor, justifyContent: 'center', alignItems: 'center' }]}
    >
      {!reduceMotion &&
        tiles.map((t) => (
          <SplashTile
            key={t.key}
            tile={t}
            size={size}
            centerX={width / 2}
            centerY={height / 2}
            build={build}
            collapse={collapse}
            isDark={isDark}
          />
        ))}
      <Animated.Image
        source={require('../assets/images/welcome.png')}
        style={[{ width: 120, height: 120, resizeMode: 'contain' }, logoStyle]}
      />
    </Animated.View>
  );
}

function SplashTile({
  tile,
  size,
  centerX,
  centerY,
  build,
  collapse,
  isDark,
}: {
  isDark: boolean;
  tile: Tile;
  size: number;
  centerX: number;
  centerY: number;
  build: SharedValue<number>;
  collapse: SharedValue<number>;
}) {
  // Each tile lands in its own slice of the build timeline: outer tiles first
  const start = tile.rank * 0.72;
  const end = start + 0.28;

  const style = useAnimatedStyle(() => {
    const p = interpolate(build.value, [start, end], [0, 1], Extrapolation.CLAMP);
    const c = collapse.value;
    const dx = (centerX - tile.x) * c;
    const dy = (centerY - tile.y) * c;
    return {
      opacity: p * (1 - c),
      transform: [
        { translateX: dx },
        { translateY: dy + (1 - p) * -36 }, // drop down onto the stack
        { rotate: TILT },
        { scale: interpolate(p, [0, 1], [1.35, 1]) * (1 - c * 0.85) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          left: tile.x - size / 2,
          top: tile.y - size / 2,
          backgroundColor: tile.color,
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tile: {
    position: 'absolute',
    borderRadius: 10,
    // A light edge (not a shadow — ~80 animated shadows is costly on iOS) separates stacked tiles
    borderWidth: 1.5,
  },
});
