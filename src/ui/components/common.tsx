/**
 * src/ui/components/common.tsx — ছোট শেয়ারড UI: চিপ, কার্ড, ব্যানার, আইকন, স্যান্ডউইচ।
 */

import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import BnText from './BnText';
import { colors, radius, spacing } from '../theme';

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({
  text,
  onPress,
  active,
}: {
  text: string;
  onPress?: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        if (onPress) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          onPress();
        }
      }}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
    >
      <BnText variant="bodyS" weight={active ? 'semiBold' : 'regular'} color={active ? colors.ink : colors.cream}>
        {text}
      </BnText>
    </Pressable>
  );
}

export function Banner({
  text,
  kind = 'info',
  actionLabel,
  onAction,
}: {
  text: string;
  kind?: 'info' | 'warn' | 'success';
  actionLabel?: string;
  onAction?: () => void;
}) {
  const bg = kind === 'warn' ? 'rgba(179,85,46,0.22)' : kind === 'success' ? 'rgba(90,122,78,0.28)' : colors.whiteA10;
  const border = kind === 'warn' ? '#C97B52' : kind === 'success' ? colors.leaf : colors.whiteA20;
  return (
    <View style={[styles.banner, { backgroundColor: bg, borderColor: border }]}>
      <BnText variant="bodyS" color={colors.cream} style={{ flex: 1 }}>
        {text}
      </BnText>
      {actionLabel && onAction ? (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
            onAction();
          }}
          hitSlop={8}
        >
          <BnText variant="bodyS" weight="semiBold" color={colors.gold}>
            {actionLabel}
          </BnText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** ছোট গোল আইকন-বাটন (haptic সহ) */
export function IconButton({
  label,
  onPress,
  size = 42,
}: {
  label: string;
  onPress: () => void;
  size?: number;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [styles.iconBtn, { width: size, height: size }, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <BnText variant="label" color={colors.cream} align="center">
        {label}
      </BnText>
    </Pressable>
  );
}

/** নম্বর ইনপুটের +/- স্টেপার (টাইপিং ছাড়াই দ্রুত) */
export function Stepper({
  value,
  onChange,
  step = 5,
  min = 0,
  max = 720,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  const set = (v: number) => {
    const clamped = Math.max(min, Math.min(max, v));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onChange(clamped);
  };
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => set(value - step)} accessibilityLabel="কমাও">
        <BnText variant="h3" color={colors.cream}>
          −
        </BnText>
      </Pressable>
      <View style={styles.stepVal}>
        <BnText variant="number" weight="semiBold" color={colors.cream} align="center">
          {value}
          {suffix ? ` ${suffix}` : ''}
        </BnText>
      </View>
      <Pressable style={styles.stepBtn} onPress={() => set(value + step)} accessibilityLabel="বাড়াও">
        <BnText variant="h3" color={colors.cream}>
          +
        </BnText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20,32,26,0.72)',
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.whiteA10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.whiteA20,
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  iconBtn: {
    borderRadius: 999,
    backgroundColor: colors.whiteA10,
    borderWidth: 1,
    borderColor: colors.whiteA20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.whiteA10,
    borderWidth: 1,
    borderColor: colors.whiteA20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    minWidth: 96,
    alignItems: 'center',
  },
});

export { BnText };
