/**
 * src/logic/cat.ts — মিনির খিদে আর মেজাজ (pure)।
 *
 * মিনি মাছ পায় শুধু পুরো একটা ব্লক (ডিফল্ট ২৫ মিনিট) কাজ হলে। আলাদা কিছু সেভ
 * করা হয় না: ledger-এর 'block' entry-ই খাবারের হিসাব। তাই ব্যাকআপেও সব থাকে।
 *
 * তিন নিয়ম: মিনি মরে না বা চলে যায় না, দোষ দেয় না, আর যেকোনো অবস্থা থেকে
 * একটা মাছেই ভালো হয়ে যায়।
 */

import type { AppData, DayKey } from './types';
import { addDaysToKey, dayKeyOf } from './time';
import { isWorkDay } from './streak';
import { toBnDigits } from './bn';
import { localMinutesOfDay } from './session';

export type CatMood = 'happy' | 'hungry' | 'sad' | 'weak' | 'sleep' | 'work';

const SLEEP_FROM = 23 * 60;
const WAKE_AT = 6 * 60;

/** এ পর্যন্ত কয়টা ব্লকের মাছ খেয়েছে; বাড়লেই মিনিকে খেতে দেখানো হয় */
export function mealCount(data: AppData): number {
  return data.ledger.filter((e) => e.kind === 'block').length;
}

export function lastMealDay(data: AppData): DayKey | null {
  let last: DayKey | null = null;
  for (const e of data.ledger) if (e.kind === 'block' && (last == null || e.dayKey > last)) last = e.dayKey;
  return last;
}

/** শেষ খাওয়ার পরে কয়টা কাজের দিন গেল (day সহ)। ছুটির দিনে খিদে বাড়ে না। */
export function hungerDays(data: AppData, day: DayKey, tz: number): number {
  let from = lastMealDay(data);
  if (from == null) {
    const first = Math.min(...data.goals.map((g) => g.activeFrom));
    from = addDaysToKey(Number.isFinite(first) ? dayKeyOf(first, data.settings.dayStartHour, tz) : day, -1);
  }
  let n = 0;
  // ৩-এর পরে অবস্থা আর বদলায় না, তাই পুরনো দিন গোনার দরকার নেই
  for (let d = day, i = 0; d > from && n < 3 && i < 14; d = addDaysToKey(d, -1), i++) {
    if (isWorkDay(d, data.settings)) n++;
  }
  return n;
}

export function catMood(data: AppData, now: number, today: DayKey, tz: number, working: boolean): CatMood {
  if (working) return 'work';
  const minute = localMinutesOfDay(now, tz);
  if (minute >= SLEEP_FROM || minute < WAKE_AT) return 'sleep';
  if (lastMealDay(data) === today) return 'happy';
  if (!isWorkDay(today, data.settings)) return 'sleep';
  return (['happy', 'hungry', 'sad', 'weak'] as const)[hungerDays(data, today, tz)];
}

/** মিনির মুখের কথা */
export function catLine(mood: CatMood, blockMin: number, minutesToFish = blockMin): string {
  const block = toBnDigits(blockMin);
  switch (mood) {
    case 'work':
      return `পাশে আছি। আর ${toBnDigits(Math.max(1, minutesToFish))} মিনিটে মাছ!`;
    case 'hungry':
      return `বাটিটা খালি… ${block} মিনিট বসবে?`;
    case 'sad':
      return `তোমাকে মিস করছি। ${block} মিনিট বসবে?`;
    case 'weak':
      return 'এসেছ? একটু বসো আমার সাথে';
    case 'sleep':
      return 'শশশ, মিনি ঘুমাচ্ছে';
    default:
      return 'আজ খেয়েছি! একটু আদর করবে?';
  }
}

/** নোটিফিকেশনে মিনির ডাক: [শিরোনাম, লেখা] */
export function catCall(hunger: number, blockMin: number, i = 0): [string, string] {
  const block = toBnDigits(blockMin);
  const sets: Array<Array<[string, string]>> = [
    [
      ['মিনি: আরেকটা মাছ হবে?', `আর ${block} মিনিট বসলেই পাই।`],
      ['মিনি: আমি টেবিলের পাশে', 'তুমি বসলে আমিও বসব।'],
    ],
    [
      ['মিনি: বাটিটা খালি…', `${block} মিনিট বসবে আমার জন্য?`],
      ['মিনি: একটা মাছ পেলে হতো', `${block} মিনিট কাজ করলেই আমার খাওয়া হয়ে যাবে।`],
    ],
    [
      ['মিনি: তোমাকে মিস করছি', `বাটিটা এখনো খালি। ${block} মিনিট বসলেই একটা মাছ।`],
      ['মিনি: দরজার দিকে তাকিয়ে আছি', 'একটু এসে বসবে? ৫ মিনিট দিয়ে শুরু করলেও হবে।'],
    ],
    [
      ['মিনি: এখনো অপেক্ষা করছি', `একবার ${block} মিনিট বসলেই আবার উঠে দাঁড়াব।`],
      ['মিনি: তুমি এলেই ভালো লাগবে', 'আজ শুধু একটা মাছ। আর কিছু লাগবে না।'],
    ],
  ];
  const set = sets[Math.max(0, Math.min(3, hunger))];
  return set[i % set.length];
}
