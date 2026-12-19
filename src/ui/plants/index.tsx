/**
 * src/ui/plants/index.tsx — গাছ রেজিস্ট্রি + বাতাসে দোলা (sway) + মসৃণ ধাপ-সংক্রমণ।
 *
 * প্রতিটি ট্যাপ/রিফ্রেশে ধাপ লাফায় না: stage ও progress আলাদা করে
 * interpolate হয় (scale, রঙ, উচ্চতা)। sway সবসময় চলে (কম অ্যানিমেশন
 * মোডে স্থির)।
 */

import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import type { PlantType } from '../../logic/types';
import { PaddyPlant } from './paddy';
import { MangoPlant, ShaplaPlant, SunflowerPlant, WheatPlant } from './others';
import type { PlantSvgProps } from './paddy';

export const PLANT_COMPONENTS: Record<PlantType, React.ComponentType<PlantSvgProps>> = {
  paddy: PaddyPlant,
  sunflower: SunflowerPlant,
  shapla: ShaplaPlant,
  mango: MangoPlant,
  wheat: WheatPlant,
};

export interface PlantViewProps {
  plantType: PlantType;
  /** 0-5 + ভগ্নাংশ */
  growth: number;
  /** সামগ্রিক স্কেল */
  scale?: number;
  lowAnimation?: boolean;
  width?: number;
}

/** বাতাসে দোলা সহ একটা গাছ */
export function PlantView({ plantType, growth, scale = 1, lowAnimation = false, width = 64 }: PlantViewProps) {
  const Comp = PLANT_COMPONENTS[plantType];
  const sway = useSharedValue(0);
  const grow = useSharedValue(growth);

  useEffect(() => {
    if (lowAnimation) {
      cancelAnimation(sway);
      sway.value = 0;
      grow.value = growth;
      return;
    }
    sway.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.quad) }),
        withTiming(-1, { duration: 2100, easing: Easing.inOut(Easing.quad) })
      ),
      -1, // অসীম
      true
    );
  }, [lowAnimation, sway]);

  useEffect(() => {
    grow.value = withTiming(growth, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [growth, grow]);

  const animStyle = useAnimatedStyle(() => {
    const g = grow.value;
    const s = 0.62 + g * 0.076; // ধাপে ধাপে সামান্য বড়
    return {
      transform: [{ rotate: `${sway.value * 1.6}deg` }, { scale: s * scale }],
    };
  });

  const stage = Math.floor(Math.min(5, Math.max(0, growth)));
  const progress = Math.min(1, Math.max(0, growth - stage));

  return (
    <Animated.View style={[{ width, height: width * 1.6, justifyContent: 'flex-end', alignItems: 'center' }, animStyle]}>
      <View style={{ width: '100%', height: '100%' }}>
        <Comp stage={stage} progress={progress} sway={0} />
      </View>
    </Animated.View>
  );
}

export default PlantView;
