/**
 * src/ui/plants/paddy.tsx — ধানের ৬ ধাপের SVG (বীজতলা → সোনালি)।
 * viewBox 100×160, গোড়া (0,160)। সব নিজে আঁকা — কোনো বাইরের ছবি নেই।
 */

import React from 'react';
import Svg, { Path, Ellipse, Circle, G } from 'react-native-svg';

export interface PlantSvgProps {
  /** 0..5 ধাপ + ভগ্নাংশ মিলিয়ে মসৃণ interpolation-এর জন্য */
  stage: number;
  progress?: number;
  /** বাতাসে দোলা: -1..1 */
  sway?: number;
  color?: string;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** ধাপ অনুযায়ী স্টক-এর রঙ */
export function stalkColor(stage: number): string {
  const stops = ['#8FA36B', '#7BA85C', '#6B9C55', '#93A94E', '#C9B45C', '#E9C46A'];
  const i = Math.min(4, Math.floor(stage));
  const t = Math.max(0, Math.min(1, stage - i));
  const c1 = stops[i];
  const c2 = stops[i + 1] ?? stops[5];
  const r = Math.round(lerp(parseInt(c1.slice(1, 3), 16), parseInt(c2.slice(1, 3), 16), t));
  const g = Math.round(lerp(parseInt(c1.slice(3, 5), 16), parseInt(c2.slice(3, 5), 16), t));
  const b = Math.round(lerp(parseInt(c1.slice(5, 7), 16), parseInt(c2.slice(5, 7), 16), t));
  return `rgb(${r},${g},${b})`;
}

/** একটা ধান গুছা আঁকা (n ডাঁটা, উচ্চতা h, রঙ) */
function PaddyCluster({ n, h, stroke, headColor, headR, sway }: { n: number; h: number; stroke: string; headColor: string; headR: number; sway: number }) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? 0 : (i - (n - 1) / 2) / ((n - 1) / 2); // -1..1
    const bx = 50 + a * 14;
    const bend = a * 10 + sway * 8;
    const tipX = bx + bend;
    const tipY = 160 - h * (1 - Math.abs(a) * 0.12);
    const midX = bx + bend * 0.3;
    const midY = 160 - h * 0.55;
    items.push(
      <G key={i}>
        <Path
          d={`M ${bx} 160 Q ${midX} ${midY} ${tipX} ${tipY}`}
          stroke={stroke}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
        />
        {headR > 0.5 && (
          <Ellipse
            cx={tipX}
            cy={tipY - headR * 0.6}
            rx={headR * 0.55}
            ry={headR}
            fill={headColor}
          />
        )}
      </G>
    );
  }
  return <>{items}</>;
}

export function PaddyPlant({ stage, progress = 0, sway = 0 }: PlantSvgProps) {
  const s = Math.max(0, Math.min(5, stage));
  const c = stalkColor(s);
  // ধাপ অনুযায়ী: ডাঁটার সংখ্যা, উচ্চতা, শীষের আকার
  if (s < 1) {
    // বীজতলা: মাটির নিচে-উপরে ছোট বীজ
    const n = 1 + Math.round(progress * 1);
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={154} rx={16} ry={5} fill="#3E5233" opacity={0.6} />
        <Ellipse cx={44} cy={152} rx={4} ry={3} fill="#8FA36B" />
        <Ellipse cx={52} cy={150} rx={4} ry={3} fill="#9DB07A" />
        {n > 1 && <Ellipse cx={58} cy={153} rx={4} ry={3} fill="#88A06B" />}
        <Path d="M 50 150 q 2 -6 5 -9" stroke="#8FA36B" strokeWidth={2} fill="none" />
      </Svg>
    );
  }
  if (s < 2) {
    // চারা: ২-৩ পাতা
    const h = lerp(28, 48, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <PaddyCluster n={3} h={h} stroke="#7BA85C" headColor="#7BA85C" headR={0} sway={sway} />
      </Svg>
    );
  }
  if (s < 3) {
    // কুশি: গুছা বেড়েছে
    const h = lerp(55, 75, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <PaddyCluster n={5} h={h} stroke="#6B9C55" headColor="#6B9C55" headR={0} sway={sway} />
      </Svg>
    );
  }
  if (s < 4) {
    // থোড়: পাতা মোটা, ডাঁটা ফুলেছে
    const h = lerp(85, 100, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <PaddyCluster n={6} h={h} stroke="#93A94E" headColor="#A9B058" headR={lerp(2, 4, progress)} sway={sway} />
      </Svg>
    );
  }
  if (s < 5) {
    // শীষ: সবুজ শীষ এসেছে
    const h = lerp(105, 120, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <PaddyCluster n={7} h={h} stroke={c} headColor="#C9B45C" headR={lerp(5, 7, progress)} sway={sway} />
      </Svg>
    );
  }
  // সোনালি পাকা ধান
  const h = 128;
  return (
    <Svg viewBox="0 0 100 160">
      <PaddyCluster n={7} h={h} stroke={c} headColor="#F2C879" headR={8} sway={sway} />
      {/* দানা ঝলক */}
      <Circle cx={38} cy={34} r={1.4} fill="#FFE9B0" />
      <Circle cx={62} cy={30} r={1.2} fill="#FFE9B0" />
    </Svg>
  );
}

export default PaddyPlant;
