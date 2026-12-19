/**
 * src/ui/components/ProgressRing.tsx — আজকের মোট সময়ের বৃত্তাকার প্রগ্রেস (SVG)।
 */

import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import BnText from './BnText';
import { colors } from '../theme';

export interface ProgressRingProps {
  /** 0..1 */
  progress: number;
  size?: number;
  label: string;
  sublabel?: string;
}

export function ProgressRing({ progress, size = 120, label, sublabel }: ProgressRingProps) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.whiteA20} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.gold}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - p)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>
        <BnText variant="h3" weight="bold" color={colors.cream}>
          {label}
        </BnText>
        {sublabel ? (
          <BnText variant="label" color={colors.creamDim}>
            {sublabel}
          </BnText>
        ) : null}
      </View>
    </View>
  );
}

export default ProgressRing;
