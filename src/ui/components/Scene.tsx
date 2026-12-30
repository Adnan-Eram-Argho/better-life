/**
 * দৃশ্য: আসল সময়ের আকাশ, পাহাড়, হ্রদ, আর সামনে মিনির বসার পাড়।
 * স্থির অংশ একটাই SVG; নড়ে শুধু মেঘ ও জোনাকি।
 */
import React, { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { rgbStr, skyForMinutes, type SkyPhase } from '../../logic/sky';

type RGB = [number, number, number];
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** দিনের আলো অনুযায়ী পাহাড়ের রং: রাতে নীলচে, ভোর-সন্ধ্যায় উষ্ণ */
function tint(c: RGB, p: SkyPhase): string {
  const amt = p.name === 'night' ? 0.72 : p.name === 'noon' ? 0 : 0.34;
  const to: RGB = p.name === 'night' ? [14, 20, 46] : [92, 58, 84];
  return rgbStr([0, 1, 2].map((i) => c[i] + (to[i] - c[i]) * amt) as RGB);
}

function Pine({ x, y, s, fill }: { x: number; y: number; s: number; fill: string }) {
  return (
    <G x={x} y={y} scale={s}>
      <Path d="M-2 0V-6H-14L-6 -16H-11L-4 -26H-8L0 -42 8 -26H4L11 -16H6L14 -6H2V0Z" fill={fill} />
    </G>
  );
}

const Backdrop = memo(function Backdrop({ minute, height, width }: { minute: number; height: number; width: number }) {
  const p = skyForMinutes(minute);
  const sun = { x: p.sunX * 390, y: 210 - p.sunY * 130 };
  const snow = tint([240, 245, 255], p);
  const far = tint([138, 158, 206], p);
  const mid = tint([92, 114, 172], p);
  const wood = tint([52, 78, 128], p);
  const shore = tint([34, 56, 100], p);
  const lakeTop = p.name === 'night' ? '#2A3A6B' : rgbStr(p.mid);
  const lakeLow = p.name === 'night' ? '#141D40' : rgbStr(p.top);
  const shine = p.isNight ? '#F3F0DC' : '#FFE9AE';
  return (
    <Svg width={width} height={height} viewBox="0 0 390 380" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={rgbStr(p.top)} />
          <Stop offset="0.6" stopColor={rgbStr(p.mid)} />
          <Stop offset="1" stopColor={rgbStr(p.low)} />
        </LinearGradient>
        <LinearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lakeTop} />
          <Stop offset="1" stopColor={lakeLow} />
        </LinearGradient>
        <RadialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={p.isNight ? '#DCE8FF' : '#FFF1C2'} stopOpacity={p.isNight ? 0.35 : 0.8} />
          <Stop offset="1" stopColor={p.isNight ? '#DCE8FF' : '#FFF1C2'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={-400} width={390} height={401} fill={rgbStr(p.top)} />
      <Rect width={390} height={270} fill="url(#sky)" />
      {p.isNight &&
        Array.from({ length: 40 }, (_, i) => (
          <Circle key={i} cx={rnd(i) * 390} cy={rnd(i, 9) * 200} r={0.6 + rnd(i, 7) * 1.1} fill="#F4F6E8" opacity={0.35 + rnd(i, 5) * 0.6} />
        ))}
      <Circle cx={sun.x} cy={sun.y} r={74} fill="url(#glow)" />
      <Circle cx={sun.x} cy={sun.y} r={p.isNight ? 19 : 25} fill={p.isNight ? '#F3F0DC' : '#FFE08A'} />
      {p.isNight && (
        <>
          <Circle cx={sun.x - 6} cy={sun.y - 4} r={3.5} fill="#DAD6BE" />
          <Circle cx={sun.x + 6} cy={sun.y + 5} r={5} fill="#DAD6BE" />
        </>
      )}
      <Path d="M-10 262 46 196 74 220 128 158 176 214 204 192 246 232 300 172 344 218 372 198 400 226V270H-10Z" fill={far} />
      <Path d="M128 158 106 183 118 180 127 190 137 179 152 186ZM300 172 281 193 292 190 301 199 309 189 320 193ZM46 196 34 210 45 207 57 207Z" fill={snow} />
      <Path d="M0 244Q40 214 84 232T170 236 250 226 330 234 390 218V272H0Z" fill={mid} />
      {Array.from({ length: 30 }, (_, i) => (
        <Pine key={i} x={i * 13.6 + rnd(i, 2) * 5} y={264} s={0.38 + rnd(i, 6) * 0.3} fill={wood} />
      ))}
      <Path d="M0 262H390V380H0Z" fill="url(#lake)" />
      <Path d="M0 262H390V266Q300 270 200 267T0 268Z" fill={wood} />
      {Array.from({ length: 9 }, (_, i) => {
        // চাঁদ বা সূর্যের আলো পানিতে
        const w = 30 - i * 1.6 + rnd(i, 8) * 14;
        return <Path key={i} d={`M${sun.x - w / 2 + (rnd(i, 4) - 0.5) * 12} ${275 + i * 9}h${w}`} stroke={shine} strokeOpacity={0.5 - i * 0.04} strokeWidth={2} strokeLinecap="round" />;
      })}
      <Path d="M40 286h38M150 280h26M212 300h44M96 316h30M20 334h26" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M0 330Q40 334 74 352T150 380H0ZM390 318Q350 326 326 348T262 380H390Z" fill={shore} />
      <Path d="M52 380Q70 334 195 332T338 380Z" fill={shore} />
      <Pine x={16} y={338} s={1.5} fill={shore} />
      <Pine x={44} y={346} s={1.05} fill={shore} />
      <Pine x={374} y={328} s={1.65} fill={shore} />
      <Pine x={346} y={342} s={1.1} fill={shore} />
    </Svg>
  );
});

function Cloud({ i, width, height, still }: { i: number; width: number; height: number; still: boolean }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    x.set(withRepeat(withTiming(26, { duration: 14_000 + i * 5000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(x);
  }, [still, i, x]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width * [0.04, 0.72, 0.3][i], top: height * [0.32, 0.38, 0.4][i], opacity: 0.75 }, st]}>
      <Svg width={[92, 70, 56][i]} height={34} viewBox="0 0 92 34">
        <Path d="M10 32Q0 32 1 24 3 16 13 17 17 4 32 6 42 -3 55 7 68 5 71 16 88 15 90 25 90 32 82 32Z" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

function Firefly({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useSharedValue(0);
  const glow = useSharedValue(0.15);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 4200 + rnd(i, 3) * 3600, easing: Easing.inOut(Easing.sin) }), -1, true));
    glow.set(withRepeat(withSequence(withTiming(1, { duration: 800 + i * 90 }), withTiming(0.1, { duration: 1300 })), -1));
    return () => {
      cancelAnimation(t);
      cancelAnimation(glow);
    };
  }, [i, t, glow]);
  const dx = 18 + rnd(i, 5) * 34;
  const st = useAnimatedStyle(() => ({ opacity: glow.get(), transform: [{ translateX: t.get() * dx }, { translateY: Math.sin(t.get() * 6) * 9 }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.firefly, { left: rnd(i) * width * 0.9, top: height * (0.66 + rnd(i, 2) * 0.24) }, st]} />
  );
}

export function Scene({
  minute,
  width,
  height,
  still,
  children,
}: {
  /** দিনের মিনিট; ৫ মিনিটের ধাপে দিলে অকারণে আবার আঁকা হয় না */
  minute: number;
  width: number;
  height: number;
  still: boolean;
  /** সামনে, নিচের মাঝখানে বসে (মিনি) */
  children?: React.ReactNode;
}) {
  const p = skyForMinutes(minute);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Backdrop minute={minute} width={width} height={height} />
      {!p.isNight && [0, 1, 2].map((i) => <Cloud key={i} i={i} width={width} height={height} still={still} />)}
      {p.isNight && !still && Array.from({ length: 7 }, (_, i) => <Firefly key={i} i={i} width={width} height={height} />)}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  firefly: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFE98A', zIndex: 4 },
});
