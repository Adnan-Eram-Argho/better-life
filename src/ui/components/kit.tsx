/** সব স্ক্রিনের সাধারণ অংশ: বাটন, কার্ড, চিপ, স্টেপার, নিচ থেকে ওঠা শিট। */
import React, { useRef } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Txt } from './Txt';
import { Icon, type IconName } from './Icon';
import { radius, space, spring, usePalette } from '../theme';
import { formatTimeBn, toBnDigits } from '../../logic/bn';

export function tap(style: 'light' | 'medium' = 'light') {
  const s = style === 'light' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium;
  Haptics.impactAsync(s).catch(() => undefined);
}

/** চাপলে সামান্য দেবে যায়; ৫০০ms-এর মধ্যে দ্বিতীয় ট্যাপ ধরে না */
function Press({
  onPress,
  style,
  children,
  label,
  disabled,
  heavy,
  outer,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  outer?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  label: string;
  disabled?: boolean;
  heavy?: boolean;
}) {
  const scale = useSharedValue(1);
  const last = useRef(0);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      style={outer}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => scale.set(withSpring(0.96, spring))}
      onPressOut={() => scale.set(withSpring(1, spring))}
      onPress={() => {
        const t = Date.now();
        if (heavy && t - last.current < 500) return;
        last.current = t;
        tap(heavy ? 'medium' : 'light');
        onPress();
      }}
    >
      <Animated.View style={[style, disabled && { opacity: 0.45 }, anim]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  hint,
  onPress,
  tone = 'primary',
  size = 'md',
  icon,
  disabled,
  style,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  tone?: 'primary' | 'gold' | 'quiet';
  size?: 'lg' | 'md';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = usePalette();
  const bg = tone === 'primary' ? c.primary : tone === 'gold' ? c.gold : c.sunken;
  const fg = tone === 'primary' ? c.onPrimary : tone === 'gold' ? c.onGold : c.ink;
  return (
    <Press
      heavy
      label={label}
      disabled={disabled}
      onPress={onPress}
      outer={style}
      style={[styles.button, size === 'lg' ? styles.buttonLg : null, { backgroundColor: bg }]}
    >
      <View style={styles.buttonRow}>
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Txt kind={size === 'lg' ? 'title' : 'strong'} color={fg} center>
          {label}
        </Txt>
      </View>
      {hint ? (
        <Txt kind="small" color={fg} center>
          {hint}
        </Txt>
      ) : null}
    </Press>
  );
}

export function IconButton({ icon, label, onPress, color, bg }: { icon: IconName; label: string; onPress: () => void; color?: string; bg?: string }) {
  const c = usePalette();
  return (
    <Press label={label} onPress={onPress} style={[styles.iconBtn, { backgroundColor: bg ?? c.sunken }]}>
      <Icon name={icon} size={22} color={color ?? c.ink} />
    </Press>
  );
}

export function Card({ children, style, tone = 'plain' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plain' | 'gold' }) {
  const c = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: tone === 'gold' ? c.goldSoft : c.card }, style]}>{children}</View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Press label={label} onPress={onPress} style={[styles.chip, { backgroundColor: active ? c.primary : c.sunken }]}>
      <Txt kind="smallStrong" color={active ? c.onPrimary : c.ink} numberOfLines={1}>
        {label}
      </Txt>
    </Press>
  );
}

export function Stepper({
  value,
  onChange,
  step,
  min,
  max,
  format,
  label,
  big,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min: number;
  max: number;
  format?: (v: number) => string;
  label: string;
  big?: boolean;
}) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  return (
    <View style={styles.stepper}>
      <IconButton icon="minus" label={`${label} কমাও`} onPress={() => set(value - step)} />
      <Txt kind={big ? 'title' : 'strong'} center style={{ minWidth: big ? 170 : 92 }}>
        {format ? format(value) : toBnDigits(value)}
      </Txt>
      <IconButton icon="plus" label={`${label} বাড়াও`} onPress={() => set(value + step)} />
    </View>
  );
}

export function TimeStepper({ value, onChange, min = 240, max = 1365, step = 15, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string }) {
  return <Stepper label={label} value={value} onChange={onChange} step={step} min={min} max={max} format={formatTimeBn} />;
}

export function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120 }}>
        <Txt>{label}</Txt>
        {hint ? (
          <Txt kind="small" dim>
            {hint}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** ভেতরের পাতার কাঠামো: শিরোনাম + স্ক্রল */
export function Page({ title, back, right, children }: { title: string; back?: boolean; right?: React.ReactNode; children: React.ReactNode }) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        {back ? (
          <IconButton icon="back" label="ফিরে যাও" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        ) : null}
        <Txt kind="title" style={{ flex: 1 }} numberOfLines={1} accessibilityRole="header">
          {title}
        </Txt>
        {right}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + 40, gap: space.lg }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6,18,24,0.55)' }]} onPress={onClose} accessibilityLabel="বন্ধ করো" />
        <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.xl }]}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: space.lg, minHeight: 50, justifyContent: 'center' },
  buttonLg: { borderRadius: radius.lg, paddingVertical: 14 },
  buttonRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 9, maxWidth: 260 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xs },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.xl, gap: space.md },
});
