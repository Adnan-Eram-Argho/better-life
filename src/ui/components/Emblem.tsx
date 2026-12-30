/** কাজ চেনার পাঁচ চিহ্ন (তারা, সূর্য, চাঁদ, গ্রহ, ধূমকেতু): সময় দিলে উজ্জ্বল হয়, আস্তে ভাসে। */
import React, { useEffect } from 'react';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { EmblemType } from '../../logic/types';

/** ১০০×১০০ ঘরে, মাঝখান ৫০,৫০; কোণগুলো stroke দিয়ে গোল হয় */
const STAR = 'M50 22 58.2 38.7 76.6 41.3 63.3 54.3 66.5 72.7 50 64 33.5 72.7 36.7 54.3 23.4 41.3 41.8 38.7Z';

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const DIM: RGB = [128, 142, 190];

const COLORS: Record<EmblemType, { main: RGB; soft: RGB }> = {
  paddy: { main: [255, 201, 77], soft: [255, 232, 163] },
  sunflower: { main: [255, 159, 67], soft: [255, 209, 128] },
  shapla: { main: [198, 206, 255], soft: [146, 158, 226] },
  mango: { main: [240, 128, 152], soft: [255, 214, 165] },
  wheat: { main: [112, 214, 232], soft: [200, 244, 250] },
};

function Body({ type, main, soft }: { type: EmblemType; main: string; soft: string }) {
  switch (type) {
    case 'sunflower':
      return (
        <>
          <Path d="M50 17V25M50 75V83M17 50H25M75 50H83M26.7 26.7 32.3 32.3M67.7 67.7 73.3 73.3M26.7 73.3 32.3 67.7M67.7 32.3 73.3 26.7" stroke={main} strokeWidth={5} strokeLinecap="round" />
          <Circle cx={50} cy={50} r={18} fill={main} />
          <Circle cx={45} cy={45} r={8} fill={soft} opacity={0.7} />
        </>
      );
    case 'shapla':
      return (
        <>
          <Path d="M58 23A28 28 0 1 0 77 58 23 23 0 0 1 58 23Z" fill={main} stroke={main} strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={38} cy={52} r={4} fill={soft} />
          <Circle cx={49} cy={66} r={3} fill={soft} />
        </>
      );
    case 'mango':
      return (
        <G rotation={-18} origin="50,50">
          <Path d="M18 50A32 9 0 0 1 82 50" stroke={soft} strokeWidth={5} fill="none" strokeLinecap="round" />
          <Circle cx={50} cy={50} r={20} fill={main} />
          <Ellipse cx={44} cy={42} rx={8} ry={5} fill={soft} opacity={0.55} />
          <Path d="M18 50A32 9 0 0 0 82 50" stroke={soft} strokeWidth={5} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'wheat':
      return (
        <>
          <Path d="M56 32Q36 44 14 80 46 66 70 48Z" fill={soft} opacity={0.4} />
          <Path d="M60 36Q46 46 30 66 50 56 68 44Z" fill={soft} opacity={0.75} />
          <Circle cx={64} cy={37} r={13} fill={main} />
          <Circle cx={67} cy={33} r={5} fill={soft} />
        </>
      );
    default:
      return (
        <>
          <Path d={STAR} fill={main} stroke={main} strokeWidth={7} strokeLinejoin="round" />
          <Path d="M50 28 45 41 33 44" stroke={soft} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );
  }
}

export function Emblem({
  type,
  growth,
  width = 64,
  still = false,
  delay = 0,
}: {
  type: EmblemType;
  /** 0-5, ভগ্নাংশ সহ */
  growth: number;
  width?: number;
  /** ভাসা বন্ধ */
  still?: boolean;
  delay?: number;
}) {
  const float = useSharedValue(0);
  const grow = useSharedValue(growth);

  useEffect(() => {
    if (still) {
      cancelAnimation(float);
      float.set(0);
      return;
    }
    float.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true)));
    return () => cancelAnimation(float);
  }, [still, delay, float]);

  useEffect(() => {
    grow.set(withTiming(growth, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [growth, grow]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: -float.get() * width * 0.07 }, { scale: 0.62 + Math.min(5, Math.max(0, grow.get())) * 0.076 }],
  }));

  const k = Math.max(0, Math.min(5, growth)) / 5;
  const { main, soft } = COLORS[type];
  const id = `halo-${type}`;
  return (
    <Animated.View style={[{ width, height: width }, anim]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0.25" stopColor={mix(main, main, 0)} stopOpacity={0.55} />
            <Stop offset="1" stopColor={mix(main, main, 0)} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} opacity={0.15 + k * 0.85} />
        <Body type={type} main={mix(DIM, main, 0.25 + k * 0.75)} soft={mix(DIM, soft, 0.35 + k * 0.65)} />
      </Svg>
    </Animated.View>
  );
}
