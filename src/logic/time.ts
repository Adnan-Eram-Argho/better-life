/**
 * src/logic/time.ts — দিন/সপ্তাহ হিসাবের pure ফাংশন।
 *
 * dayKey নিয়ম: ডিভাইসের লোকাল সময় থেকে dayStartHour ঘণ্টা বিয়োগ করে
 * তারিখ বের করা হয়। তাই dayStartHour=4 হলে ভোর ৪টা থেকে পরদিন ভোর ৪টা
 * পর্যন্ত এক "দিন"। রাত ২টার কাজ আগের দিনের হিসাবে যায়।
 */

import type { DayKey } from './types';

const MS_PER_MIN = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

export function dayKeyOf(ts: number, dayStartHour: number, tzOffsetMinutes: number): DayKey {
  // লোকাল ওয়াল-ক্লক: UTC + tzOffset (পূর্বে tzOffset ধনাত্মক)
  const localMs = ts + tzOffsetMinutes * MS_PER_MIN - dayStartHour * MS_PER_HOUR;
  const d = new Date(localMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** dayKey → লোকাল "দিনের শুরু" (dayStartHour ঘণ্টায়) এর UTC ms */
export function dayStartFromKey(dayKey: DayKey, dayStartHour: number, tzOffsetMinutes: number): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  // লোকাল মাঝরাতের UTC ms: UTC timestamp = লোকাল - tzOffset
  const localMidnightMs = Date.UTC(y, m - 1, d, 0, 0, 0) - tzOffsetMinutes * MS_PER_MIN;
  return localMidnightMs + dayStartHour * MS_PER_HOUR;
}

/** দুটো dayKey-এর মধ্যে কতদিন (b - a) */
export function daysBetweenKeys(a: DayKey, b: DayKey): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / MS_PER_DAY);
}

/** dayKey যোগ/বিয়োগ */
export function addDaysToKey(dayKey: DayKey, delta: number): DayKey {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d) + delta * MS_PER_DAY;
  const nd = new Date(t);
  const ny = nd.getUTCFullYear();
  const nm = String(nd.getUTCMonth() + 1).padStart(2, '0');
  const nd2 = String(nd.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd2}`;
}

/** সপ্তাহ key: সোমবার-শুরু সপ্তাহ, "2026-W51" আকারে */
export function weekKeyOf(dayKey: DayKey): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // সোম=0
  const monday = t - dow * MS_PER_DAY;
  const jan1 = Date.UTC(new Date(monday).getUTCFullYear(), 0, 1);
  const week = Math.floor((monday - jan1) / MS_PER_DAY / 7) + 1;
  return `${new Date(monday).getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** ঐ সপ্তাহের সব dayKey (সোমবার থেকে রবিবার) */
export function weekDaysOf(dayKey: DayKey): DayKey[] {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  const monday = t - dow * MS_PER_DAY;
  const out: DayKey[] = [];
  for (let i = 0; i < 7; i++) {
    out.push(addDaysToKey(dateKeyFromUtc(monday + i * MS_PER_DAY), 0));
  }
  return out;
}

function dateKeyFromUtc(ts: number): DayKey {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const MS = {
  MIN: MS_PER_MIN,
  HOUR: MS_PER_HOUR,
  DAY: MS_PER_DAY,
};

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** মিনিট → "২ ঘ ৩০ মি" আকারের অংশ (ঘণ্টা, মিনিট) */
export function splitMinutes(totalMs: number): { hours: number; minutes: number } {
  const totalMin = Math.floor(totalMs / MS_PER_MIN);
  return { hours: Math.floor(totalMin / 60), minutes: totalMin % 60 };
}
