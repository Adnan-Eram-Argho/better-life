/**
 * __tests__/session.test.ts — সেশন ক্রেডিট, চেক-ইন reconciliation, ৪ ঘণ্টার ক্যাপ,
 * মধ্যরাত পেরোনো, ঘড়ি পিছিয়ে যাওয়া, দিনে ভাগ।
 */

import {
  reconcileSession,
  finalizeSessionCredit,
  splitMsByDay,
  sessionCreditByDay,
  planCheckInChain,
  blocksFromCredited,
  SESSION_CAP_MS,
} from '../src/logic/session';
import type { Session, Settings } from '../src/logic/types';
import { DEFAULT_SETTINGS } from '../src/logic/types';
import { MS } from '../src/logic/time';

const TZ = 360;
const S: Settings = { ...DEFAULT_SETTINGS };

function mkSession(start: number, over: Partial<Session> = {}): Session {
  return {
    id: 's1',
    goalId: 'g1',
    startedAt: start,
    segments: [{ start, end: null }],
    lastCheckInAt: null,
    endedAt: null,
    note: null,
    creditedMs: 0,
    manualAdjustMs: 0,
    checkinLog: [],
    flags: {},
    ...over,
  };
}

describe('চেক-ইন reconciliation', () => {
  const start = Date.UTC(2026, 11, 19, 4, 0, 0); // ঢাকা ১০:০০

  test('সব চেক-ইন ঠিক সময়ে: পুরো সময় চলমান', () => {
    const s = mkSession(start);
    const now = start + 80 * MS.MIN;
    // +25 ও +50 নিশ্চিত, +75-এর জানালা এখনো খোলা
    s.checkinLog = [start + 25 * MS.MIN + 60_000, start + 50 * MS.MIN + 30_000];
    const r = reconcileSession(s, now, S);
    expect(r.status).toBe('running');
    expect(r.creditedMs).toBe(50 * MS.MIN);
  });

  test('চেক-ইন মিস: শেষ সফল চেক-ইন পর্যন্ত ক্রেডিট', () => {
    const s = mkSession(start);
    const now = start + 3 * 60 * MS.MIN; // ৩ ঘণ্টা পরে ফিরেছে
    s.checkinLog = [start + 25 * MS.MIN + 60_000, start + 50 * MS.MIN]; // +75 মিস
    const r = reconcileSession(s, now, S);
    expect(r.status).toBe('expired');
    expect(r.creditedMs).toBe(50 * MS.MIN);
    expect(r.stillRunning).toBe(false);
  });

  test('একটাও চেক-ইন নেই: প্রথম due-এর গ্রেস পেরোলে ০ ক্রেডিট', () => {
    const s = mkSession(start);
    const now = start + 40 * MS.MIN; // 25+5=30 মিনিট পেরিয়েছে
    const r = reconcileSession(s, now, S);
    expect(r.status).toBe('expired');
    expect(r.creditedMs).toBe(0);
  });

  test('গ্রেসের ভেতরে ফিরলে expired নয়', () => {
    const s = mkSession(start);
    const now = start + 29 * MS.MIN; // 25 মিনিটের due, 5 গ্রেস
    const r = reconcileSession(s, now, S);
    expect(r.status).toBe('running');
  });

  test('৪ ঘণ্টার ক্যাপ: সব ঠিক থাকলেও creditedMs সর্বোচ্চ ৪ ঘণ্টা', () => {
    const s = mkSession(start);
    const now = start + 5 * MS.HOUR;
    const log: number[] = [];
    for (let k = 1; k <= 9; k++) log.push(start + k * 25 * MS.MIN);
    s.checkinLog = log;
    const r = reconcileSession(s, now, S);
    expect(r.creditedMs).toBeLessThanOrEqual(SESSION_CAP_MS);
    expect(r.creditedMs).toBe(4 * MS.HOUR);
    expect(r.status === 'capped' || r.status === 'expired').toBe(true);
  });

  test('ঘড়ি পিছিয়ে গেলে (now < start): suspicious', () => {
    const s = mkSession(start);
    const r = reconcileSession(s, start - MS.HOUR, S);
    expect(r.status).toBe('suspicious');
  });

  test('২৪ ঘণ্টার বেশি চলমান: suspicious', () => {
    const s = mkSession(start);
    const r = reconcileSession(s, start + 25 * MS.HOUR, S);
    expect(r.status).toBe('suspicious');
  });

  test('নোটিফিকেশন দেরিতে এলেও হিসাব ঠিক (timestamp-ই আসল)', () => {
    const s = mkSession(start);
    // +25-এর নোটিফিকেশন ২০ মিনিট দেরিতে এসেছে, আমি ৪৫ মিনিটে ট্যাপ করলাম
    // → +25 due-টা নিশ্চিত হয়নি (25+5=30 জানালা পেরিয়ে গেছে), কিন্তু
    //   অ্যাপ ৪৫ মিনিটে খুললে: 50-এর due এখনো জানালার ভেতর (50+5=55)
    // 25-এর জানালা পেরোনো + নিশ্চিত না হওয়ায় expired, ক্রেডিট 0
    const now = start + 45 * MS.MIN;
    s.checkinLog = [];
    const r = reconcileSession(s, now, S);
    expect(r.status).toBe('expired');
    expect(r.creditedMs).toBe(0);
  });
});

describe('finalizeSessionCredit', () => {
  test('ইচ্ছাকৃত শেষে চলমান অংশ পুরোটা ক্রেডিট', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const s = mkSession(start);
    const endedAt = start + 40 * MS.MIN;
    expect(finalizeSessionCredit(s, endedAt, S)).toBe(40 * MS.MIN);
  });

  test('বিরতিসহ সেশন: বন্ধ + চলমান অংশ যোগ', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const s = mkSession(start, {
      segments: [
        { start, end: start + 20 * MS.MIN },
        { start: start + 50 * MS.MIN, end: null },
      ],
    });
    const endedAt = start + 80 * MS.MIN;
    expect(finalizeSessionCredit(s, endedAt, S)).toBe(50 * MS.MIN);
  });

  test('৪ ঘণ্টার বেশি হলে ক্যাপ', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const s = mkSession(start);
    expect(finalizeSessionCredit(s, start + 5 * MS.HOUR, S)).toBe(4 * MS.HOUR);
  });
});

describe('দিনে ভাগ (dayStartHour পেরোনো সেশন)', () => {
  test('dayStartHour=4: মাঝরাত পেরোলেও দিন বদলায় না (রাত ২টার কাজ আগের দিনের)', () => {
    // ঢাকা 2026-12-19 23:00 শুরু → 2026-12-20 01:00 শেষ; দিন-সীমা ভোর ৪টা
    const start = Date.UTC(2026, 11, 19, 17, 0, 0);
    const end = Date.UTC(2026, 11, 19, 19, 0, 0);
    const parts = splitMsByDay(start, end, 4, TZ);
    expect(parts).toHaveLength(1);
    expect(parts[0].dayKey).toBe('2026-12-19');
    expect(parts[0].ms).toBe(2 * MS.HOUR);
  });

  test('dayStartHour=0: মাঝরাত পেরোলে দুই দিনে ভাগ', () => {
    // ঢাকা 2026-12-19 23:00 → 2026-12-20 01:00, দিন-সীমা মাঝরাত
    const start = Date.UTC(2026, 11, 19, 17, 0, 0);
    const end = Date.UTC(2026, 11, 19, 19, 0, 0);
    const parts = splitMsByDay(start, end, 0, TZ);
    expect(parts).toHaveLength(2);
    const byKey = Object.fromEntries(parts.map((p) => [p.dayKey, p.ms]));
    expect(byKey['2026-12-19']).toBe(60 * MS.MIN);
    expect(byKey['2026-12-20']).toBe(60 * MS.MIN);
  });

  test('ভোর ৩টা-৫টার সেশন dayStartHour=4-এ দুই দিনে', () => {
    // ঢাকা 03:00 → 05:00; দিন-সীমা ঢাকা 04:00
    const start = Date.UTC(2026, 11, 19, 21, 0, 0);
    const end = Date.UTC(2026, 11, 19, 23, 0, 0);
    const parts = splitMsByDay(start, end, 4, TZ);
    expect(parts).toHaveLength(2);
    const byKey = Object.fromEntries(parts.map((p) => [p.dayKey, p.ms]));
    expect(byKey['2026-12-19']).toBe(60 * MS.MIN);
    expect(byKey['2026-12-20']).toBe(60 * MS.MIN);
  });

  test('sessionCreditByDay সব সেগমেন্ট একত্র করে', () => {
    const start = Date.UTC(2026, 11, 19, 17, 0, 0);
    const s = mkSession(start, {
      segments: [
        { start, end: start + 30 * MS.MIN },
        { start: start + 45 * MS.MIN, end: start + 90 * MS.MIN },
      ],
    });
    const parts = sessionCreditByDay(s, S, TZ);
    expect(parts.reduce((sum, p) => sum + p.ms, 0)).toBe(75 * MS.MIN);
  });
});

describe('চেক-ইন শৃঙ্খল পরিকল্পনা', () => {
  test('+25, +50, +75... সর্বোচ্চ ৪ ঘণ্টা', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const dues = planCheckInChain('s1', start, start, S, TZ);
    expect(dues.length).toBeGreaterThan(5);
    expect(dues[0].dueAt).toBe(start + 25 * MS.MIN);
    expect(dues[1].dueAt).toBe(start + 50 * MS.MIN);
    // সবই ভবিষ্যতে
    for (const d of dues) expect(d.dueAt).toBeGreaterThan(start);
    // সর্বোচ্চ ৪ ঘণ্টার মধ্যে
    for (const d of dues) expect(d.dueAt).toBeLessThanOrEqual(start + 4 * MS.HOUR);
  });

  test('রাত ১১টার পরের due নীরব', () => {
    // ঢাকা 22:00 শুরু → +25 মিনিট পর 22:25 (সচল), +50 → 22:50 (সচল), +75 → 23:15 (নীরব)
    const start = Date.UTC(2026, 11, 19, 16, 0, 0);
    const dues = planCheckInChain('s1', start, start, S, TZ);
    expect(dues[0].silent).toBe(false);
    expect(dues[2].silent).toBe(true);
  });
});

describe('ব্লক গণনা', () => {
  test('প্রতি ২৫ মিনিটে এক ব্লক', () => {
    expect(blocksFromCredited(24 * MS.MIN, S)).toBe(0);
    expect(blocksFromCredited(25 * MS.MIN, S)).toBe(1);
    expect(blocksFromCredited(74 * MS.MIN, S)).toBe(2);
    expect(blocksFromCredited(75 * MS.MIN, S)).toBe(3);
  });
});
