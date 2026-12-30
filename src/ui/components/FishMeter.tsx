/**
 * দিনের লক্ষ্য মাছের সারিতে: এক মাছ = এক চেক-ইন ব্লক (২৫ মিনিট)।
 * মিনিটের সংখ্যার চেয়ে "আর তিনটা মাছ" চোখে সহজে ধরা পড়ে।
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Path, Rect } from 'react-native-svg';
import { usePalette } from '../theme';

/** ৬৬×৫০ ঘরে, মুখ বাঁ দিকে */
export const FISH = 'M4 25C12 8 34 4 47 20L58 9C62 6 65 8 64 12L59 25 64 38C65 42 62 44 58 41L47 30C34 46 12 42 4 25Z';

export function FishMeter({ doneMs, targetMs, blockMs }: { doneMs: number; targetMs: number; blockMs: number }) {
  const c = usePalette();
  const total = Math.max(1, Math.ceil(targetMs / blockMs));
  const w = total > 20 ? 28 : total > 10 ? 36 : 42;
  return (
    <View
      accessible
      accessibilityLabel={`${total}টার মধ্যে ${Math.floor(doneMs / blockMs)}টা মাছ`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 7, rowGap: 5, justifyContent: 'center' }}
    >
      {Array.from({ length: total }, (_, i) => {
        // শেষ মাছটা ছোট হতে পারে, লক্ষ্যের বাকি অংশটুকু
        const len = Math.min(blockMs, targetMs - i * blockMs);
        const f = Math.max(0, Math.min(1, (doneMs - i * blockMs) / len));
        return (
          <Svg key={i} width={w} height={w * 0.76} viewBox="0 0 69 50">
            <Defs>
              <ClipPath id={`f${i}`}>
                <Rect x={0} y={0} width={69 * f} height={50} />
              </ClipPath>
            </Defs>
            <Path d={FISH} fill={c.sunken} stroke={c.line} strokeWidth={4} strokeLinejoin="round" />
            {f > 0 ? <Path d={FISH} fill={c.gold} stroke={c.gold} strokeWidth={4} strokeLinejoin="round" clipPath={`url(#f${i})`} /> : null}
            <Circle cx={16} cy={21} r={3} fill={f > 0.25 ? c.onGold : c.line} />
          </Svg>
        );
      })}
    </View>
  );
}
