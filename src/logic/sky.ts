/**
 * src/logic/sky.ts — দিনের সময় অনুযায়ী আকাশের রঙ (pure)।
 * ভোর, দুপুর, সন্ধ্যা, রাত — মসৃণ interpolation সহ।
 */

export interface SkyPhase {
  name: 'dawn' | 'noon' | 'dusk' | 'night';
  /** উপরের রঙ → নিচের রঙ (দুই স্টপ) */
  top: [number, number, number];
  mid: [number, number, number];
  low: [number, number, number];
  /** সূর্য/চাঁদের আনুভূমিক অবস্থান (0-1) ও উল্লম্ব (0=দিগন্তে, 1=উঁচুতে) */
  sunX: number;
  sunY: number;
  isNight: boolean;
}

const PHASES: Record<SkyPhase['name'], SkyPhase> = {
  dawn: {
    name: 'dawn',
    top: [86, 74, 132],
    mid: [212, 132, 138],
    low: [250, 194, 134],
    sunX: 0.18,
    sunY: 0.12,
    isNight: false,
  },
  noon: {
    name: 'noon',
    top: [96, 158, 196],
    mid: [150, 200, 216],
    low: [214, 236, 224],
    sunX: 0.82,
    sunY: 0.68,
    isNight: false,
  },
  dusk: {
    name: 'dusk',
    top: [84, 58, 122],
    mid: [173, 108, 138],
    low: [244, 176, 118],
    sunX: 0.18,
    sunY: 0.06,
    isNight: false,
  },
  night: {
    name: 'night',
    top: [14, 20, 40],
    mid: [26, 34, 62],
    low: [42, 52, 84],
    sunX: 0.82,
    sunY: 0.6,
    isNight: true,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRGB(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * লোকাল দিনের মিনিট (0-1439) থেকে আকাশের অবস্থা।
 * সময়রেখা: রাত(0-4) → ভোর(4-7) → দুপুর(7-16) → সন্ধ্যা(16-19) → রাত(19-24)
 * দুই প্রান্তের মাঝে মসৃণ blend।
 */
export function skyForMinutes(minOfDay: number): SkyPhase {
  const m = ((minOfDay % 1440) + 1440) % 1440;
  let from: SkyPhase['name'];
  let to: SkyPhase['name'];
  let t: number;

  if (m < 4 * 60) return PHASES.night;
  if (m < 7 * 60) {
    from = 'night';
    to = 'dawn';
    t = (m - 4 * 60) / (3 * 60);
  } else if (m < 9 * 60) {
    from = 'dawn';
    to = 'noon';
    t = (m - 7 * 60) / (2 * 60);
  } else if (m < 16 * 60) {
    return PHASES.noon;
  } else if (m < 18.5 * 60) {
    from = 'noon';
    to = 'dusk';
    t = (m - 16 * 60) / (2.5 * 60);
  } else if (m < 19.5 * 60) {
    return PHASES.dusk;
  } else {
    from = 'dusk';
    to = 'night';
    t = Math.min(1, (m - 19.5 * 60) / (1.5 * 60));
  }

  const a = PHASES[from];
  const b = PHASES[to];
  // night→dawn blend-এ t>=0.25 হলে ভোর (৪-৭টা ভোরের সময়)
  const name: SkyPhase['name'] =
    from === 'night' && to === 'dawn' && t >= 0.25 ? 'dawn' : t < 0.5 ? a.name : b.name;
  return {
    name,
    top: lerpRGB(a.top, b.top, t),
    mid: lerpRGB(a.mid, b.mid, t),
    low: lerpRGB(a.low, b.low, t),
    sunX: lerp(a.sunX, b.sunX, t),
    sunY: lerp(a.sunY, b.sunY, t),
    isNight: b.isNight ? t > 0.5 : a.isNight && t <= 0.5,
  };
}

export function rgbStr(c: [number, number, number], alpha = 1): string {
  const r = Math.round(Math.min(255, Math.max(0, c[0])));
  const g = Math.round(Math.min(255, Math.max(0, c[1])));
  const b = Math.round(Math.min(255, Math.max(0, c[2])));
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/** UTC timestamp → sky (tzOffsetMinutes = getTimezoneOffset()-এর নেগেটিভ রূপ) */
export function skyForNow(ts: number, tzOffsetMinutes: number): SkyPhase {
  const local = new Date(ts + tzOffsetMinutes * 60_000);
  return skyForMinutes(local.getUTCHours() * 60 + local.getUTCMinutes());
}
