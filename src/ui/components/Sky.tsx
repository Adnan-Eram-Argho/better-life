/**
 * src/ui/components/Sky.tsx — আসল সময় অনুযায়ী আকাশ, পাহাড়, তারা, জোনাকি।
 * সব SVG/View দিয়ে নিজে আঁকা। অ্যানিমেশন শুধু স্ক্রিন দৃশ্যমান থাকলে চলে।
 */

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { skyForNow, rgbStr } from '../../logic/sky';
import { colors } from '../theme';

export interface SkyProps {
  now: number;
  tz: number;
  height: number;
  lowAnimation?: boolean;
}

/** deterministic pseudo-random (তারার অবস্থান স্থির রাখতে) */
function seeded(i: number, salt = 1): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function Star({ x, y, r, tw }: { x: number; y: number; r: number; tw: number }) {
  const op = useSharedValue(0.9);
  useEffect(() => {
    if (tw) {
      op.value = withRepeat(
        withSequence(withTiming(0.2, { duration: 1600 + seeded(x + y) * 1200 }), withTiming(0.9, { duration: 1900 })),
        -1,
        false
      );
    }
    return () => cancelAnimation(op);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tw]);
  const style = useAnimatedStyle(() => ({ opacity: op.value }));
  return (
    <Animated.View style={[styles.star, { left: `${x * 100}%`, top: `${y * 100}%`, width: r, height: r }, style]} />
  );
}

function Firefly({ i, lowAnimation }: { i: number; lowAnimation: boolean }) {
  const x = useSharedValue(seeded(i) * 90 + 5);
  const y = useSharedValue(30 + seeded(i, 2) * 45);
  const op = useSharedValue(0.8);
  useEffect(() => {
    if (lowAnimation) return;
    x.value = withRepeat(
      withSequence(
        withTiming(seeded(i) * 80 + 10, { duration: 4000 + seeded(i, 3) * 3000, easing: Easing.inOut(Easing.quad) }),
        withTiming(seeded(i) * 90 + 5, { duration: 5000 + seeded(i, 4) * 3000, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
    y.value = withRepeat(
      withSequence(
        withTiming(25 + seeded(i, 2) * 50, { duration: 3500 + seeded(i, 5) * 2500, easing: Easing.inOut(Easing.quad) }),
        withTiming(30 + seeded(i, 2) * 40, { duration: 4500 + seeded(i, 6) * 2500, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
    op.value = withRepeat(
      withSequence(withTiming(0.1, { duration: 900 }), withTiming(0.9, { duration: 1200 }), withTiming(0.4, { duration: 700 })),
      -1
    );
    return () => {
      cancelAnimation(x);
      cancelAnimation(y);
      cancelAnimation(op);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowAnimation]);
  const style = useAnimatedStyle(() => ({
    position: 'absolute',
    left: `${x.value}%`,
    top: `${y.value}%`,
    opacity: op.value,
  }));
  return (
    <Animated.View style={style}>
      <View style={styles.firefly} />
    </Animated.View>
  );
}

export function Sky({ now, tz, height, lowAnimation = false }: SkyProps) {
  const phase = useMemo(() => skyForNow(now, tz), [now, tz]);
  const stars = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        x: seeded(i),
        y: seeded(i, 9) * 0.55,
        r: 1.2 + seeded(i, 7) * 1.8,
      })),
    []
  );

  return (
    <View style={[styles.wrap, { height }]}>
      {/* আকাশের গ্রেডিয়েন্ট: তিন স্টপ */}
      <View style={[styles.abs, { backgroundColor: rgbStr(phase.top) }]} />
      <View style={[styles.abs, { backgroundColor: rgbStr(phase.mid), opacity: 0.6 }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'transparent' }]}>
        <Svg viewBox="0 0 100 100" preserveAspectRatio="none" style={styles.absSvg}>
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={rgbStr(phase.top)} />
              <stop offset="0.55" stopColor={rgbStr(phase.mid)} />
              <stop offset="1" stopColor={rgbStr(phase.low)} />
            </linearGradient>
          </defs>
          <Path d="M 0 0 H 100 V 100 H 0 Z" fill="url(#skyGrad)" />
        </Svg>
      </View>

      {/* রাতের তারা */}
      {phase.isNight &&
        stars.map((s, i) => <Star key={i} x={s.x} y={s.y} r={s.r} tw={i % 3 === 0 ? 1 : 0} />)}

      {/* সূর্য / চাঁদ */}
      <View
        style={[
          styles.orb,
          {
            left: `${phase.sunX * 100}%`,
            top: `${(1 - phase.sunY) * 62}%`,
            backgroundColor: phase.isNight ? '#F4EFE0' : colors.gold,
            shadowColor: phase.isNight ? '#DDE6F0' : colors.gold,
          },
        ]}
      >
        {phase.isNight && <View style={styles.moonCut} />}
      </View>

      {/* জোনাকি (রাতে) */}
      {phase.isNight && !lowAnimation && (
        <>
          {Array.from({ length: 7 }, (_, i) => (
            <Firefly key={i} i={i} lowAnimation={lowAnimation} />
          ))}
        </>
      )}

      {/* লেয়ারড পাহাড় (parallax অনুভূতি) */}
      <View style={styles.mountains}>
        <Svg viewBox="0 0 100 30" preserveAspectRatio="none" style={styles.fillSvg}>
          <Path d="M 0 30 L 0 16 Q 12 2 24 14 Q 36 24 48 10 Q 62 0 74 13 Q 86 24 100 12 L 100 30 Z" fill={rgbStr(phase.isNight ? [30, 40, 64] : [74, 92, 108], 0.95)} />
        </Svg>
        <Svg viewBox="0 0 100 22" preserveAspectRatio="none" style={[styles.fillSvg, { height: '72%' }]}>
          <Path d="M 0 22 L 0 12 Q 16 2 30 11 Q 46 20 60 8 Q 74 0 88 10 Q 94 15 100 12 L 100 22 Z" fill={rgbStr(phase.isNight ? [20, 30, 50] : [56, 74, 86], 0.97)} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
  },
  abs: {
    ...StyleSheet.absoluteFill,
  },
  absSvg: {
    ...StyleSheet.absoluteFill,
  },
  fillSvg: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  star: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#F5F1DE',
  },
  orb: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    marginLeft: -27,
    shadowOpacity: 0.65,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  moonCut: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(14,20,40,0.35)',
    left: 22,
    top: -8,
  },
  mountains: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '34%',
    justifyContent: 'flex-end',
  },
  firefly: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#F5E6A8',
    shadowColor: '#F5E6A8',
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
});

export default Sky;
