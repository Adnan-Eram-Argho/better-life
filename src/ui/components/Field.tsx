/**
 * src/ui/components/Field.tsx — ধান ক্ষেত দৃশ্য: আকাশ + মাঠ + গাছগুলো।
 * গাছগুলো সেশন শেষে স্থায়ীভাবে লেগে থাকে; আজকের গাছ লাইভ বড় হয়।
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { FieldPlant } from '../../logic/types';
import { PlantView } from '../plants';
import { Sky } from './Sky';
import { rgbStr } from '../../logic/sky';
import { skyForNow } from '../../logic/sky';

export interface FieldProps {
  now: number;
  tz: number;
  field: FieldPlant[];
  /** আজকের লাইভ গাছ (চলমান সেশনের) */
  livePlant?: { plantType: FieldPlant['plantType']; growth: number } | null;
  lowAnimation?: boolean;
  height?: number;
  /** হালকা গ্রেইন টেক্সচার */
  grain?: boolean;
}

export function Field({ now, tz, field, livePlant, lowAnimation = false, height = 300, grain = true }: FieldProps) {
  const phase = useMemo(() => skyForNow(now, tz), [now, tz]);
  // সাম্প্রতিক ১২টা গাছ দেখাই (পুরনোগুলো ক্ষেতের ইতিহাস)
  const plants = useMemo(() => field.slice(-12), [field]);

  const fieldTint: [number, number, number] = phase.isNight ? [24, 38, 32] : phase.name === 'noon' ? [96, 138, 82] : [62, 98, 60];
  const fieldTint2: [number, number, number] = phase.isNight ? [16, 28, 24] : phase.name === 'noon' ? [76, 118, 68] : [44, 74, 44];

  return (
    <View style={[styles.wrap, { height }]}>
      <Sky now={now} tz={tz} height={height} lowAnimation={lowAnimation} />

      {/* মাঠ: দুই লেয়ার বাঁকা ক্ষেত */}
      <View style={styles.fieldLayer}>
        <Svg viewBox="0 0 100 40" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Path d="M 0 40 L 0 18 Q 30 8 55 16 Q 80 24 100 12 L 100 40 Z" fill={rgbStr(fieldTint)} />
        </Svg>
        <Svg viewBox="0 0 100 30" preserveAspectRatio="none" style={[StyleSheet.absoluteFill, { top: '34%' }]}>
          <Path d="M 0 30 L 0 14 Q 26 4 52 12 Q 78 20 100 8 L 100 30 Z" fill={rgbStr(fieldTint2)} />
        </Svg>
      </View>

      {/* লাইভ গাছ (আজকের) */}
      {livePlant && (
        <View style={styles.livePlant} pointerEvents="none">
          <PlantView plantType={livePlant.plantType} growth={livePlant.growth} lowAnimation={lowAnimation} width={72} scale={1.15} />
        </View>
      )}

      {/* স্থায়ী গাছগুলো */}
      {plants.map((p) => (
        <View
          key={p.id}
          style={[styles.plant, { left: `${Math.round(p.x * 100)}%` }]}
          pointerEvents="none"
        >
          <PlantView plantType={p.plantType} growth={p.stage + p.progress} lowAnimation={lowAnimation} width={40} scale={0.8} />
        </View>
      ))}

      {/* হালকা গ্রেইন */}
      {grain && <View style={styles.grain} pointerEvents="none" />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    borderRadius: 0,
  },
  fieldLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
  },
  livePlant: {
    position: 'absolute',
    bottom: 6,
    left: '50%',
    marginLeft: -36,
  },
  plant: {
    position: 'absolute',
    bottom: 2,
    marginLeft: -20,
  },
  grain: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(247,239,220,0.03)',
  },
});

export default Field;
