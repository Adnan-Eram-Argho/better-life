/**
 * src/logic/glyph.ts — Nothing Phone (3a)-এর পেছনের আলোর ছবি (pure)।
 *
 * C (২০টা, লম্বা) = চলতি ২৫ মিনিটের ব্লক, A (১১টা) = আজকের লক্ষ্য,
 * B (৫টা) = শুধু উদযাপনে। ফল: ৩৬টা উজ্জ্বলতা, 0-4096।
 */

export const GLYPH_COUNT = 36;
export const GLYPH_MAX = 4096;
export const HARVEST_GLYPH_MS = 5000;
/** একটানা জ্বলে থাকা আলো চোখে ও ব্যাটারিতে কম লাগুক */
const CALM = 1600;

const C = { from: 0, count: 20 };
const A = { from: 20, count: 11 };

export type GlyphMode = 'off' | 'running' | 'paused' | 'due' | 'harvest';

export interface GlyphInput {
  mode: GlyphMode;
  /** চলতি ব্লকের কতটা হলো, 0-1 */
  block: number;
  /** দিনের লক্ষ্যের কতটা হলো, 0-1 */
  day: number;
  /** এই অবস্থা শুরু হওয়ার পরে কত ms */
  t: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** ০ থেকে ১ হয়ে আবার ০, নিঃশ্বাসের মতো */
const breathe = (t: number, period: number) => (1 - Math.cos((2 * Math.PI * t) / period)) / 2;

/** count-টা আলোর value অংশ ভরা; শেষেরটা আংশিক জ্বলে */
function fill(out: number[], from: number, count: number, value: number, level: number, reverse = false): void {
  for (let i = 0; i < count; i++) {
    // প্রথমটা সবসময় জ্বলে, যাতে শুরু করলেই আলো দেখা যায়
    const f = i === 0 ? 1 : clamp01(clamp01(value) * count - i);
    out[reverse ? from + count - 1 - i : from + i] = Math.round(f * level);
  }
}

export function glyphFrame({ mode, block, day, t }: GlyphInput): number[] | null {
  if (mode === 'off') return null;
  const out = new Array<number>(GLYPH_COUNT).fill(0);
  if (mode === 'due') {
    return out.fill(Math.round((0.1 + 0.9 * breathe(t, 2000)) * GLYPH_MAX));
  }
  if (mode === 'harvest') {
    if (t >= HARVEST_GLYPH_MS) return null;
    // প্রথমে ঢেউ দিয়ে ভরে, তারপর সব একসাথে কয়েকবার জ্বলে
    if (t < 1500) return out.map((_, i) => ((i + 1) / GLYPH_COUNT <= t / 1500 ? GLYPH_MAX : 0));
    return out.fill(Math.round((1 - breathe(t - 1500, 700)) * GLYPH_MAX));
  }
  const level = mode === 'paused' ? CALM * (0.25 + 0.75 * breathe(t, 4000)) : CALM;
  fill(out, C.from, C.count, block, level);
  fill(out, A.from, A.count, day, CALM, true); // A_11 নিচে, তাই উল্টো দিক থেকে
  return out;
}

/** এই অবস্থায় আলো কত ঘন ঘন বদলাতে হবে */
export function glyphInterval(mode: GlyphMode): number {
  return mode === 'running' ? 1000 : 80;
}
