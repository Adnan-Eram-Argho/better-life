/**
 * src/ui/plants/others.tsx — সূর্যমুখী, শাপলা, আম চারা, গম — ৬ ধাপের SVG।
 * সব নিজে আঁকা; viewBox 100×160, গোড়া (0,160)।
 */

import React from 'react';
import Svg, { Path, Ellipse, Circle, G } from 'react-native-svg';
import { stalkColor, type PlantSvgProps } from './paddy';

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/* ---------- সূর্যমুখী ---------- */

export function SunflowerPlant({ stage, progress = 0, sway = 0 }: PlantSvgProps) {
  const s = Math.max(0, Math.min(5, stage));
  const stem = '#5E8A48';
  if (s < 1) {
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={153} rx={14} ry={5} fill="#3E5233" opacity={0.6} />
        <Ellipse cx={50} cy={151} rx={5} ry={3.5} fill="#8B7A4A" />
      </Svg>
    );
  }
  if (s < 2) {
    const h = lerp(30, 50, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <Path d={`M 50 160 Q ${50 + sway * 4} ${160 - h * 0.6} ${50 + sway * 8} ${160 - h}`} stroke={stem} strokeWidth={4} fill="none" strokeLinecap="round" />
        <Ellipse cx={42 + sway * 6} cy={160 - h * 0.5} rx={9} ry={5} fill="#7BA85C" transform={`rotate(-24 42 ${160 - h * 0.5})`} />
        <Ellipse cx={58 + sway * 6} cy={160 - h * 0.65} rx={9} ry={5} fill="#8DB96B" transform={`rotate(22 58 ${160 - h * 0.65})`} />
      </Svg>
    );
  }
  if (s < 3) {
    const h = lerp(60, 80, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <Path d={`M 50 160 Q ${50 + sway * 4} ${160 - h * 0.6} ${50 + sway * 8} ${160 - h}`} stroke={stem} strokeWidth={5} fill="none" strokeLinecap="round" />
        <Ellipse cx={38 + sway * 5} cy={160 - h * 0.45} rx={12} ry={7} fill="#7BA85C" transform={`rotate(-28 38 ${160 - h * 0.45})`} />
        <Ellipse cx={62 + sway * 5} cy={160 - h * 0.6} rx={12} ry={7} fill="#8DB96B" transform={`rotate(26 62 ${160 - h * 0.6})`} />
      </Svg>
    );
  }
  if (s < 4) {
    const h = lerp(90, 105, progress);
    const bud = lerp(4, 8, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <Path d={`M 50 160 Q ${50 + sway * 4} ${160 - h * 0.6} ${50 + sway * 8} ${160 - h}`} stroke={stem} strokeWidth={5} fill="none" strokeLinecap="round" />
        <Ellipse cx={40 + sway * 5} cy={160 - h * 0.4} rx={13} ry={8} fill="#7BA85C" transform={`rotate(-30 40 ${160 - h * 0.4})`} />
        <Ellipse cx={61 + sway * 5} cy={160 - h * 0.55} rx={13} ry={8} fill="#8DB96B" transform={`rotate(28 61 ${160 - h * 0.55})`} />
        <Circle cx={50 + sway * 8} cy={160 - h - 4} r={bud} fill="#B9C24E" />
      </Svg>
    );
  }
  if (s < 5) {
    const h = lerp(110, 122, progress);
    const r = lerp(10, 13, progress);
    const cx = 50 + sway * 8;
    const cy = 160 - h - 6;
    const petals = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      petals.push(<Ellipse key={i} cx={cx + Math.cos(a) * r * 0.9} cy={cy + Math.sin(a) * r * 0.9} rx={r * 0.42} ry={r * 0.22} fill="#F2C14E" transform={`rotate(${(a * 180) / Math.PI} ${cx + Math.cos(a) * r * 0.9} ${cy + Math.sin(a) * r * 0.9})`} />);
    }
    return (
      <Svg viewBox="0 0 100 160">
        <Path d={`M 50 160 Q ${50 + sway * 4} ${160 - h * 0.6} ${cx} ${160 - h}`} stroke={stem} strokeWidth={6} fill="none" strokeLinecap="round" />
        <Ellipse cx={38 + sway * 5} cy={160 - h * 0.35} rx={14} ry={9} fill="#7BA85C" transform={`rotate(-32 38 ${160 - h * 0.35})`} />
        {petals}
        <Circle cx={cx} cy={cy} r={r * 0.55} fill="#7A5A2E" />
        <Circle cx={cx} cy={cy} r={r * 0.3} fill="#94703C" />
      </Svg>
    );
  }
  // পাকা সূর্যমুখী
  const h = 128;
  const r = 15;
  const cx = 50 + sway * 8;
  const cy = 160 - h - 6;
  const petals = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    petals.push(<Ellipse key={i} cx={cx + Math.cos(a) * r * 0.95} cy={cy + Math.sin(a) * r * 0.95} rx={r * 0.45} ry={r * 0.24} fill="#F5B942" transform={`rotate(${(a * 180) / Math.PI} ${cx + Math.cos(a) * r * 0.95} ${cy + Math.sin(a) * r * 0.95})`} />);
  }
  return (
    <Svg viewBox="0 0 100 160">
      <Path d={`M 50 160 Q ${50 + sway * 4} ${160 - h * 0.6} ${cx} ${160 - h}`} stroke={stem} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Ellipse cx={36 + sway * 5} cy={160 - h * 0.3} rx={15} ry={9} fill="#7BA85C" transform={`rotate(-34 36 ${160 - h * 0.3})`} />
      {petals}
      <Circle cx={cx} cy={cy} r={r * 0.6} fill="#6B4E28" />
      <Circle cx={cx} cy={cy} r={r * 0.42} fill="#8A6432" />
      <Circle cx={cx - 2} cy={cy - 2} r={r * 0.2} fill="#A57B3F" />
    </Svg>
  );
}

/* ---------- শাপলা (জলে) ---------- */

export function ShaplaPlant({ stage, progress = 0, sway = 0 }: PlantSvgProps) {
  const s = Math.max(0, Math.min(5, stage));
  if (s < 1) {
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={150} rx={20} ry={6} fill="#26433F" opacity={0.8} />
        <Ellipse cx={48} cy={148} rx={4} ry={2.5} fill="#6E8F6A" />
      </Svg>
    );
  }
  if (s < 3) {
    // ভাসমান পাতা
    const r = lerp(12, 22, (s - 1) + progress);
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={150} rx={30} ry={7} fill="#1E3A36" opacity={0.7} />
        <Ellipse cx={42} cy={148} rx={r} ry={r * 0.4} fill="#4E7D5B" />
        <Ellipse cx={62} cy={152} rx={r * 0.8} ry={r * 0.3} fill="#5E9068" />
        <Path d={`M 52 146 q ${3 + sway * 2} -8 ${8 + sway * 4} -12`} stroke="#6E9F7A" strokeWidth={2.5} fill="none" />
      </Svg>
    );
  }
  if (s < 4) {
    // কলি
    const h = lerp(30, 45, progress);
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={150} rx={30} ry={7} fill="#1E3A36" opacity={0.7} />
        <Ellipse cx={40} cy={148} rx={20} ry={8} fill="#4E7D5B" />
        <Path d={`M 52 150 Q ${52 + sway * 3} ${150 - h * 0.6} ${52 + sway * 6} ${150 - h}`} stroke="#6E9F7A" strokeWidth={2.5} fill="none" />
        <Path d={`M ${52 + sway * 6} ${150 - h} q -7 2 -6 10 q 6 3 12 0 q 1 -8 -6 -10`} fill="#F2D7E0" />
      </Svg>
    );
  }
  // ফুল (শ্বেতশাপলা)
  const h = s < 5 ? lerp(55, 68, progress) : 74;
  const cx = 52 + sway * 6;
  const cy = 150 - h;
  return (
    <Svg viewBox="0 0 100 160">
      <Ellipse cx={50} cy={150} rx={30} ry={7} fill="#1E3A36" opacity={0.7} />
      <Ellipse cx={38} cy={148} rx={22} ry={8} fill="#4E7D5B" />
      <Ellipse cx={64} cy={152} rx={16} ry={6} fill="#5E9068" />
      <Path d={`M 52 150 Q ${52 + sway * 3} ${cy + h * 0.4} ${cx} ${cy}`} stroke="#6E9F7A" strokeWidth={2.5} fill="none" />
      <Path d={`M ${cx} ${cy} q -16 -4 -18 14 q 10 10 18 2`} fill="#F7EDF2" />
      <Path d={`M ${cx} ${cy} q 16 -4 18 14 q -10 10 -18 2`} fill="#EFE0EA" />
      <Path d={`M ${cx} ${cy} q -4 -18 4 -20 q 8 2 4 20`} fill="#FFFFFF" />
      <Path d={`M ${cx} ${cy} q -12 -14 -20 -6 q 2 12 14 12`} fill="#F2DCE6" opacity={0.9} />
      <Ellipse cx={cx} cy={cy + 8} rx={3} ry={4} fill="#F2C14E" />
    </Svg>
  );
}

/* ---------- আম চারা ---------- */

export function MangoPlant({ stage, progress = 0, sway = 0 }: PlantSvgProps) {
  const s = Math.max(0, Math.min(5, stage));
  const trunk = '#7A5A3A';
  if (s < 1) {
    return (
      <Svg viewBox="0 0 100 160">
        <Ellipse cx={50} cy={153} rx={15} ry={5} fill="#3E5233" opacity={0.6} />
        <Ellipse cx={50} cy={151} rx={5} ry={6} fill="#9C7B4F" />
        <Path d="M 50 146 q 3 -5 6 -6" stroke="#88A06B" strokeWidth={2} fill="none" />
      </Svg>
    );
  }
  const h = lerp(34 + s * 14, 48 + s * 14, progress);
  const crownR = lerp(8 + s * 6, 12 + s * 6, progress);
  const lean = sway * 6;
  const branches = [];
  if (s >= 2) {
    branches.push(<Path key="b1" d={`M 50 ${160 - h * 0.6} q ${-8 + lean * 0.3} -6 ${-14 + lean * 0.5} -12`} stroke={trunk} strokeWidth={2.5} fill="none" strokeLinecap="round" />);
    branches.push(<Path key="b2" d={`M 50 ${160 - h * 0.7} q ${8 + lean * 0.3} -6 ${14 + lean * 0.5} -11`} stroke={trunk} strokeWidth={2.5} fill="none" strokeLinecap="round" />);
  }
  const leafClusters = [
    { cx: 50 + lean, cy: 160 - h - crownR * 0.4, r: crownR, fill: '#5F8F4E' },
    { cx: 36 + lean * 0.6 + (s >= 2 ? -6 : 0), cy: 160 - h * 0.75, r: crownR * 0.7, fill: '#6FA05B' },
    { cx: 64 + lean * 0.6 + (s >= 2 ? 6 : 0), cy: 160 - h * 0.8, r: crownR * 0.7, fill: '#7FB266' },
  ];
  const mangoes = s >= 4 ? [0, 1, 2].map((i) => (
    <Ellipse key={`m${i}`} cx={50 + lean + [-12, 4, 14][i]} cy={160 - h + [2, 10, 0][i]} rx={4 + (s - 3) * 1.4} ry={5.5 + (s - 3) * 1.6} fill={s >= 5 ? '#E9A23B' : '#A8C24E'} />
  )) : null;
  return (
    <Svg viewBox="0 0 100 160">
      <Path d={`M 50 160 Q ${50 + lean * 0.2} ${160 - h * 0.55} ${50 + lean} ${160 - h}`} stroke={trunk} strokeWidth={lerp(3, 7, s / 5)} fill="none" strokeLinecap="round" />
      {branches}
      {leafClusters.map((l, i) => (
        <G key={`l${i}`}>
          <Circle cx={l.cx} cy={l.cy} r={l.r} fill={l.fill} />
          <Circle cx={l.cx - l.r * 0.3} cy={l.cy - l.r * 0.3} r={l.r * 0.7} fill={l.fill} opacity={0.8} />
        </G>
      ))}
      {mangoes}
    </Svg>
  );
}

/* ---------- গম ---------- */

export function WheatPlant({ stage, progress = 0, sway = 0 }: PlantSvgProps) {
  const s = Math.max(0, Math.min(5, stage));
  const c = stalkColor(Math.min(5, s));
  const h = 20 + s * 20 + progress * 8;
  const n = s < 2 ? 3 : s < 4 ? 5 : 7;
  const items = [];
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) / ((n - 1) / 2);
    const bx = 50 + a * 12;
    const tipX = bx + a * 6 + sway * 7;
    const tipY = 160 - h * (1 - Math.abs(a) * 0.1);
    const awns = s >= 4 ? (
      <Path d={`M ${tipX} ${tipY} l 2 -7 M ${tipX} ${tipY} l 5 -5 M ${tipX} ${tipY} l -1 -8`} stroke={s >= 5 ? '#E9C46A' : '#C9B45C'} strokeWidth={1} />
    ) : null;
    items.push(
      <G key={i}>
        <Path d={`M ${bx} 160 Q ${bx + a * 3} ${(160 + tipY) / 2} ${tipX} ${tipY}`} stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        {s >= 3 && <Ellipse cx={tipX} cy={tipY - 3} rx={2.6} ry={5} fill={s >= 5 ? '#F2C879' : '#D3BC66'} />}
        {awns}
      </G>
    );
  }
  return <Svg viewBox="0 0 100 160">{items}</Svg>;
}
