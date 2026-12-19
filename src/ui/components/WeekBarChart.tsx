/**
 * src/ui/components/WeekBarChart.tsx — গত ৭ দিনের bar chart, নিজে SVG দিয়ে আঁকা।
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import { formatDurationBn, toBnDigits } from '../../logic/bn';
import { colors } from '../theme';
import type { DayKey } from '../../logic/types';
import { MS } from '../../logic/time';

export interface WeekBarChartProps {
  /** dayKey → মোট ক্রেডিট (ms) */
  byDay: Array<{ dayKey: DayKey; ms: number; isToday?: boolean }>;
  height?: number;
}

const DAY_LETTERS = ['সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি', 'রবি'];

export function WeekBarChart({ byDay, height = 170 }: WeekBarChartProps) {
  const W = 340;
  const H = height;
  const maxMs = Math.max(MS.HOUR, ...byDay.map((d) => d.ms));
  const n = byDay.length || 1;
  const gap = 10;
  const bw = (W - gap * (n + 1)) / n;
  const chartH = H - 46;

  return (
    <View style={styles.wrap}>
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
        {/* অনুভূমিক গাইড (১ ঘণ্টা প্রতি) */}
        {[0.25, 0.5, 0.75].map((f) => (
          <Line
            key={f}
            x1={0}
            x2={W}
            y1={chartH * f + 4}
            y2={chartH * f + 4}
            stroke={colors.whiteA10}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        ))}
        {byDay.map((d, i) => {
          const x = gap + i * (bw + gap);
          const h = Math.max(d.ms > 0 ? 5 : 0, (d.ms / maxMs) * (chartH - 8));
          const y = chartH - h + 4;
          const [yy, mm, dd] = d.dayKey.split('-').map(Number);
          const dow = (new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay() + 6) % 7;
          return (
            <React.Fragment key={d.dayKey}>
              <Rect
                x={x}
                y={y}
                width={bw}
                height={h}
                rx={5}
                fill={d.isToday ? colors.gold : colors.greenSoft}
                opacity={d.isToday ? 1 : 0.85}
              />
              {d.isToday && (
                <Rect x={x - 2} y={y - 2} width={bw + 4} height={h + 4} rx={6} fill="none" stroke={colors.goldSoft} strokeWidth={1.5} />
              )}
              <SvgText
                x={x + bw / 2}
                y={H - 24}
                textAnchor="middle"
                fill={d.isToday ? colors.gold : colors.creamDim}
                fontSize={11}
                fontWeight={d.isToday ? '700' : '400'}
              >
                {DAY_LETTERS[dow]}
              </SvgText>
              <SvgText x={x + bw / 2} y={H - 8} textAnchor="middle" fill={colors.whiteA35} fontSize={10}>
                {toBnDigits(dd)}
              </SvgText>
              {d.ms > 0 && (
                <SvgText x={x + bw / 2} y={y - 6} textAnchor="middle" fill={colors.creamDim} fontSize={10}>
                  {formatDurationBn(d.ms)}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
  },
});

export default WeekBarChart;
