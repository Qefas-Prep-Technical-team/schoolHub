import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Loading placeholder with a pulsing opacity, driven by the native animation driver.
 *
 * Use this instead of NativeWind's `animate-pulse`: css-interop runs that keyframe
 * animation through Reanimated on the JS side, and several on one screen
 * (e.g. the admin dashboard) locked up the JS thread on iOS.
 */
export function PulseSkeleton({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const isDark = useColorScheme() === 'dark';
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          height,
          borderRadius: 48,
          marginHorizontal: 8,
          marginBottom: 24,
          backgroundColor: isDark ? '#1e293b' : '#e2e8f0',
          opacity,
        },
        style,
      ]}
    />
  );
}
