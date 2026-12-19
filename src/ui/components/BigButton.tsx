/**
 * src/ui/components/BigButton.tsx — বিশাল শুরু/বিরতি বাটন, নরম স্প্রিং + haptic।
 * ৫০০ms debounce যেন দুটো সেশন তৈরি না হয়।
 */

import React, { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import BnText from './BnText';
import { colors, radius, springSoft } from '../theme';

export interface BigButtonProps {
  label: string;
  sublabel?: string;
  onPress: () => void;
  /** চলমান = উষ্ণ সোনালি; থামা = সবুজ */
  kind?: 'start' | 'pause' | 'resume';
  disabled?: boolean;
  /** কম অ্যানিমেশন মোডে স্প্রিং ছোট করা */
  lowAnimation?: boolean;
}

export function BigButton({ label, sublabel, onPress, kind = 'start', disabled = false, lowAnimation = false }: BigButtonProps) {
  const scale = useSharedValue(1);
  const glow = useSharedValue(0);
  const lastPress = useRef(0);

  const bg = kind === 'start' ? colors.green : kind === 'pause' ? colors.goldDeep : colors.leaf;
  const bgDeep = kind === 'start' ? colors.greenDeep : kind === 'pause' ? '#B37F26' : '#4E7A3C';

  const handlePress = useCallback(() => {
    const now = Date.now();
    if (now - lastPress.current < 500) return; // debounce
    lastPress.current = now;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    onPress();
  }, [onPress]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    shadowOpacity: 0.28 + glow.value * 0.2,
  }));

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => {
        scale.value = withSpring(0.96, lowAnimation ? { damping: 30, stiffness: 300 } : springSoft);
        glow.value = withTiming(1, { duration: 150 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, lowAnimation ? { damping: 30, stiffness: 300 } : springSoft);
        glow.value = withTiming(0, { duration: 250 });
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.btn,
          { backgroundColor: bg, borderBottomColor: bgDeep },
          animStyle,
          disabled && styles.disabled,
        ]}
      >
        <View style={styles.inner}>
          <BnText variant="h2" weight="bold" color={kind === 'pause' ? colors.ink : colors.cream} align="center">
            {label}
          </BnText>
          {sublabel ? (
            <BnText variant="bodyS" color={kind === 'pause' ? '#5A4A22' : colors.creamDim} align="center">
              {sublabel}
            </BnText>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.lg,
    borderWidth: 0,
    borderBottomWidth: 6,
    paddingVertical: 18,
    paddingHorizontal: 28,
    shadowColor: '#0E1428',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 8,
    minWidth: 260,
  },
  inner: {
    alignItems: 'center',
    gap: 2,
  },
  disabled: {
    opacity: 0.55,
  },
});

export default BigButton;
