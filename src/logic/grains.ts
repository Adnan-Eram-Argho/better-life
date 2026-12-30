/**
 * src/logic/grains.ts — মাছ, ledger (unique key), লেভেল/উপাধি।
 *
 * ডাবল পুরস্কার আটকানো: প্রতিটি পুরস্কার ledger-এ unique key দিয়ে লেখে।
 * একই key দুইবার নয়। surprise রোল একবারই হয় এবং ledger-এ সেভ থাকে।
 */

import type { DayKey, LedgerEntry, Session, Settings } from './types';
import { dayKeyOf } from './time';
import { blocksFromCredited, blocksFromManual, sessionCreditByDay } from './session';

/** দৈনিক লক্ষ্য পূরণের বোনাস */
export const DAILY_GOAL_BONUS = 3;
/** সেশন নোট লিখলে বোনাস */
export const NOTE_BONUS = 1;
/** সপ্তাহের কাজের দিন পূরণে বড় বোনাস */
export const WEEKLY_BONUS = 10;
/** DAILY_CHECK গোল পূরণে */
export const CHECK_GOAL_GRAINS = 2;
/** COUNT গোল পূরণে */
export const COUNT_GOAL_GRAINS = 3;

export function totalGrains(ledger: LedgerEntry[]): number {
  return ledger.reduce((sum, e) => sum + e.amount, 0);
}

/** ledger-এ key আগে থেকে আছে কি না */
export function hasLedgerKey(ledger: LedgerEntry[], key: string): boolean {
  return ledger.some((e) => e.key === key);
}

/**
 * নতুন entry-গুলো যোগ করে, তবে শুধু যেগুলোর key আগে থেকে নেই।
 * ফেরত দেয় [নতুন ledger, যোগ হওয়া entry-গুলো]।
 */
export function appendLedger(
  ledger: LedgerEntry[],
  entries: LedgerEntry[]
): { ledger: LedgerEntry[]; added: LedgerEntry[] } {
  const seen = new Set(ledger.map((e) => e.key));
  const added: LedgerEntry[] = [];
  for (const e of entries) {
    if (seen.has(e.key)) continue;
    seen.add(e.key);
    added.push(e);
  }
  return { ledger: [...ledger, ...added], added };
}

/** একটা সেশনের ব্লক মাছ entry-গুলো বানায় ("session:ID:block3") */
export function blockEntriesForSession(
  s: Session,
  settings: Settings,
  tzOffsetMinutes: number
): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  const autoBlocks = blocksFromCredited(s.creditedMs - s.manualAdjustMs, settings);
  const manualBlocks = blocksFromManual(s.manualAdjustMs, settings);
  const endAt = s.endedAt ?? s.startedAt;
  const endDay = dayKeyOf(endAt, settings.dayStartHour, tzOffsetMinutes);
  for (let b = 1; b <= autoBlocks; b++) {
    entries.push({
      key: `session:${s.id}:block${b}`,
      dayKey: endDay,
      kind: 'block',
      amount: 1,
      at: endAt,
    });
  }
  for (let b = 1; b <= manualBlocks; b++) {
    entries.push({
      key: `session:${s.id}:manual${b}`,
      dayKey: endDay,
      kind: 'block',
      amount: 1,
      at: endAt,
      meta: { manual: 1 },
    });
  }
  return entries;
}

/** সেশন শেষ হওয়ার মুহূর্তে surprise রোল (০-২) — seeded, একবারই */
export function rollSurprise(seed: string): number {
  // সহজ deterministic hash → 0..2
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const v = (h >>> 0) % 100;
  if (v < 50) return 0;
  if (v < 85) return 1;
  return 2;
}

export interface Level {
  index: number;
  title: string;
  min: number;
}

/** মোট মাছ অনুযায়ী উপাধি */
export const LEVELS: Level[] = [
  { index: 0, title: 'নতুন মুখ', min: 0 },
  { index: 1, title: 'চেনা মুখ', min: 25 },
  { index: 2, title: 'বন্ধু', min: 80 },
  { index: 3, title: 'ভালো বন্ধু', min: 180 },
  { index: 4, title: 'প্রিয় বন্ধু', min: 350 },
  { index: 5, title: 'আপনজন', min: 600 },
  { index: 6, title: 'মিনির সবচেয়ে আপন', min: 1000 },
];

export function levelFor(totalGrains: number): Level {
  let lv = LEVELS[0];
  for (const l of LEVELS) {
    if (totalGrains >= l.min) lv = l;
  }
  return lv;
}

export function nextLevel(totalGrains: number): Level | null {
  for (const l of LEVELS) {
    if (totalGrains < l.min) return l;
  }
  return null;
}

/** দিনের মোট যাচাইকৃত সময় (সব সেশন মিলিয়ে, dayKey অনুযায়ী ভাগ করা) */
export function creditedMsByDay(
  sessions: Session[],
  settings: Settings,
  tzOffsetMinutes: number
): Map<DayKey, number> {
  const acc = new Map<DayKey, number>();
  for (const s of sessions) {
    if (s.creditedMs <= 0) continue;
    // যাচাইকৃত সময়ের বেশি কখনো গোনা হবে না (৪ ঘণ্টার সীমা সহ)
    let left = s.creditedMs;
    for (const part of sessionCreditByDay(s, settings, tzOffsetMinutes)) {
      const ms = Math.min(left, part.ms);
      if (ms <= 0) continue;
      left -= ms;
      acc.set(part.dayKey, (acc.get(part.dayKey) ?? 0) + ms);
    }
  }
  return acc;
}
