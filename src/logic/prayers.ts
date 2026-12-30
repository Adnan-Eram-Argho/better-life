/**
 * src/logic/prayers.ts — নামাজের ওয়াক্ত (pure)।
 *
 * সময় ব্যবহারকারী নিজে বসায়: লোকেশন লাগে না, আর নিজের মসজিদের জামাতের
 * সময়ও দেওয়া যায়। শুরুতে সব বন্ধ।
 */

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerTime {
  key: PrayerKey;
  on: boolean;
  /** লোকাল দিনের মিনিট */
  min: number;
}

export const PRAYERS: Record<PrayerKey, { name: string; of: string; from: number; to: number; start: number }> = {
  fajr: { name: 'ফজর', of: 'ফজরের', from: 3 * 60, to: 7 * 60, start: 5 * 60 + 30 },
  dhuhr: { name: 'জোহর', of: 'জোহরের', from: 11 * 60 + 30, to: 15 * 60, start: 13 * 60 + 15 },
  asr: { name: 'আসর', of: 'আসরের', from: 14 * 60 + 30, to: 18 * 60 + 30, start: 16 * 60 },
  maghrib: { name: 'মাগরিব', of: 'মাগরিবের', from: 17 * 60, to: 20 * 60, start: 17 * 60 + 20 },
  isha: { name: 'এশা', of: 'এশার', from: 18 * 60, to: 23 * 60 + 45, start: 19 * 60 + 30 },
};

export const DEFAULT_PRAYERS: PrayerTime[] = (Object.keys(PRAYERS) as PrayerKey[]).map((key) => ({
  key,
  on: false,
  min: PRAYERS[key].start,
}));

/** নামাজের আগে-পরে এতটুকু সময় কাজের ডাক চুপ থাকে */
const BEFORE = 5;
const AFTER = 20;

/** এই মিনিটে নামাজ চললে নামাজ শেষের মিনিট, নইলে null */
export function prayerUntil(prayers: PrayerTime[], minute: number): number | null {
  const p = prayers.find((x) => x.on && minute >= x.min - BEFORE && minute < x.min + AFTER);
  return p ? p.min + AFTER : null;
}
