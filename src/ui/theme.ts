/**
 * src/ui/theme.ts — ধান ক্ষেতের রঙ ও টাইপোগ্রাফি।
 * গ্রামবাংলার ধানক্ষেত: গাঢ় সবুজ, সোনালি, উষ্ণ বেগুনি-কমলা।
 */

export const colors = {
  /** ক্ষেত */
  gold: '#F2C879',
  goldDeep: '#D9A441',
  goldSoft: '#E8C97A',
  greenDeep: '#1E3325',
  green: '#2E4A3D',
  greenSoft: '#5A7A4E',
  leaf: '#7BA85C',
  stem: '#5E8A48',
  /** আকাশ */
  skyViolet: '#543A7A',
  skyMauve: '#AD6C8A',
  skyOrange: '#F4B076',
  /** রাত */
  nightInk: '#0E1428',
  nightMid: '#1A2240',
  nightLow: '#2A3454',
  /** UI */
  cream: '#F7EFDC',
  creamDim: '#E5D9C0',
  ink: '#22301F',
  white: '#FFFDF6',
  danger: '#B3552E',
  whiteA10: 'rgba(255,253,246,0.10)',
  whiteA20: 'rgba(255,253,246,0.20)',
  whiteA35: 'rgba(255,253,246,0.35)',
  darkA55: 'rgba(14,20,40,0.55)',
  darkA75: 'rgba(14,20,40,0.75)',
};

export const fonts = {
  /** শিরোনাম: Baloo Da 2 */
  heading: 'BalooDa2__Regular' as const,
  headingBold: 'BalooDa2__Bold' as const,
  headingMedium: 'BalooDa2__Medium' as const,
  headingSemiBold: 'BalooDa2__SemiBold' as const,
  /** দেহ: Hind Siliguri */
  body: 'HindSiliguri__Regular' as const,
  bodyMedium: 'HindSiliguri__Medium' as const,
  bodySemiBold: 'HindSiliguri__SemiBold' as const,
  bodyBold: 'HindSiliguri__Bold' as const,
  /** fallback */
  noto: 'NotoSansBengali__Regular' as const,
};

/** বাংলা যুক্তাক্ষর কাটা না যায় তাই অন্তত ১.৫× lineHeight */
export function bnLineHeight(fontSize: number): number {
  return Math.round(fontSize * 1.5);
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
};

/** নরম স্প্রিং — বড় বাটনের জন্য */
export const springSoft = { damping: 16, stiffness: 170, mass: 0.9 } as const;
export const springGentle = { damping: 22, stiffness: 120, mass: 1 } as const;

/** ধানের ধাপ অনুযায়ী গাছের রঙ (interpolation-এর প্রান্তিক বিন্দু হিসেবেও) */
export const stageColors = {
  seed: '#8FA36B',
  seedling: '#7BA85C',
  tiller: '#6B9C55',
  booting: '#93A94E',
  panicle: '#C9B45C',
  ripe: '#E9C46A',
  golden: '#F2C879',
};
