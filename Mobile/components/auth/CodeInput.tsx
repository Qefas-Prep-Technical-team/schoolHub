/**
 * Six separate digit boxes backed by one hidden TextInput (mobile version of
 * the web's InputOTP). Supports paste and SMS/email one-time-code autofill.
 */
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useColorScheme } from 'nativewind';

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
  accent: string;
  length?: number;
  autoFocus?: boolean;
  editable?: boolean;
}

export function CodeInput({ value, onChange, accent, length = 6, autoFocus = true, editable = true }: CodeInputProps) {
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const digits = value.split('');

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel="Verification code input">
      <View style={styles.row}>
        {Array.from({ length }).map((_, i) => {
          const isActive = focused && (i === digits.length || (i === length - 1 && digits.length === length));
          const filled = Boolean(digits[i]);
          return (
            <View
              key={i}
              style={[
                styles.box,
                {
                  backgroundColor: isDark ? '#0f172a' : '#ffffff',
                  borderColor: isActive ? accent : filled ? accent + '80' : isDark ? '#1e293b' : '#e2e8f0',
                  borderWidth: isActive ? 2 : 1.5,
                  boxShadow: isActive ? `0 0 0 4px ${accent}22` : undefined,
                },
              ]}
            >
              <Text style={[styles.digit, { color: isDark ? '#ffffff' : '#0f172a' }]}>{digits[i] ?? ''}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus={autoFocus}
        editable={editable}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hidden}
        caretHidden
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: { flex: 1, aspectRatio: 0.85, maxHeight: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: 'LexendBold', fontSize: 24 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
