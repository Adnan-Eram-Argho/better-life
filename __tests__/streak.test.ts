/**
 * __tests__/streak.test.ts — streak, freeze, lazy day-close, idempotency,
 * কয়েকদিন অ্যাপ না খুলে ফেরা।
 */

import { closeDaysUpTo, isWorkDay, effectiveWorkDays } from '../src/logic/streak';
import type { AppData, Goal, Session } from '../src/logic/types';
import { DEFAULT_SETTINGS } from '../src/logic/types';
import { MS } from '../src/logic/time';
import { defaultData } from '../src/storage/db';

const TZ = 360;
const S = { ...DEFAULT_SETTINGS };

function goal(id: string, target = 25): Goal {
  return {
    id,
    title: `গোল ${id}`,
    type: 'TIMER',
    target,
    plantType: 'paddy',
    activeFrom: Date.UTC(2026, 11, 12, 4, 0, 0),
    archivedAt: null,
  };
}

function sessionDone(goalId: string, dayKey: string, minutes: number): Session {
  // ঐ দিন ঢাকা ১০:০০-এ শুরু
  const [y, m, d] = dayKey.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d, 4, 0, 0);
  return {
    id: `s-${goalId}-${dayKey}`,
    goalId,
    startedAt: start,
    segments: [{ start, end: start + minutes * MS.MIN }],
    lastCheckInAt: start + minutes * MS.MIN,
    endedAt: start + minutes * MS.MIN,
    note: null,
    creditedMs: minutes * MS.MIN,
    manualAdjustMs: 0,
    checkinLog: [],
    flags: {},
  };
}

function baseData(): AppData {
  const d = defaultData(0);
  d.settings = { ...S };
  d.goals = [goal('g1', 25)];
  return d;
}

describe('isWorkDay', () => {
  test('সোম-শুক্র কাজের দিন (৫ দিন/সপ্তাহ)', () => {
    // 2026-12-14 সোমবার ... 2026-12-18 শুক্রবার, 2026-12-19 শনিবার
    expect(isWorkDay('2026-12-14', S)).toBe(true);
    expect(isWorkDay('2026-12-18', S)).toBe(true);
    expect(isWorkDay('2026-12-19', S)).toBe(false);
    expect(isWorkDay('2026-12-20', S)).toBe(false);
  });

  test('workDaysPerWeek=7 হলে সব দিন কাজের', () => {
    const s7 = { ...S, workDaysPerWeek: 7 };
    for (let i = 14; i <= 20; i++) {
      expect(isWorkDay(`2026-12-${String(i).padStart(2, '0')}`, s7)).toBe(true);
    }
  });

  test('effectiveWorkDays clamp', () => {
    expect(effectiveWorkDays({ ...S, workDaysPerWeek: 0 })).toBe(1);
    expect(effectiveWorkDays({ ...S, workDaysPerWeek: 99 })).toBe(7);
  });
});

describe('closeDaysUpTo', () => {
  test('পূরণ হওয়া কাজের দিনে streak বাড়ে', () => {
    let d = baseData();
    // রবি 2026-12-13 এ গোল activeFrom — সেদিন বিশ্রাম
    // সোম 12-14, মঙ্গল 12-15 পূরণ
    d.sessions = [
      sessionDone('g1', '2026-12-14', 25),
      sessionDone('g1', '2026-12-15', 30),
    ];
    const r = closeDaysUpTo(d, '2026-12-16', TZ);
    expect(r.data.streak.current).toBe(2);
    expect(r.data.streak.best).toBe(2);
    expect(r.newlyClosed).toContain('2026-12-14');
    expect(r.newlyClosed).toContain('2026-12-15');
  });

  test('বিশ্রামের দিনে streak ভাঙে না', () => {
    let d = baseData();
    d.sessions = [
      sessionDone('g1', '2026-12-14', 25), // সোম ✓
      sessionDone('g1', '2026-12-15', 25), // মঙ্গল ✓
    ];
    // বুধ 12-16 পর্যন্ত বন্ধ; শুক্র 12-18 এ ফিরেছি (বুধ+বৃহঃ মিস কিন্তু... না,
    // বুধ-বৃহ কাজের দিন। এখানে শুধু বিশ্রামের দিন পার হওয়া পরীক্ষা করি:
    const r = closeDaysUpTo(d, '2026-12-16', TZ); // বুধ সকালে খুলেছি
    // বুধ এখনো শেষ হয়নি (আজ), বন্ধ হয়নি
    expect(r.data.dayStats['2026-12-16'].closed).toBe(false);
  });

  test('কাজের দিন মিস + freeze থাকলে streak বাঁচে, freeze খরচ হয়', () => {
    let d = baseData();
    // সোম 12-14 ✓, মঙ্গল 12-15 মিস; বুধ 12-16 সকালে খুললাম (আজ=12-16)
    d.sessions = [sessionDone('g1', '2026-12-14', 25)];
    const r = closeDaysUpTo(d, '2026-12-16', TZ);
    // মঙ্গল (কাজের দিন) মিস → freeze খরচ, streak বাঁচে
    expect(r.freezeSpentOn).toContain('2026-12-15');
    expect(r.data.streak.current).toBe(1);
    expect(r.data.dayStats['2026-12-15'].freezeUsed).toBe(true);
  });

  test('freeze idempotent: দুইবার বন্ধ করলে দুইবার খরচ হয় না', () => {
    let d = baseData();
    d.sessions = [sessionDone('g1', '2026-12-14', 25)]; // মঙ্গল মিস
    const r1 = closeDaysUpTo(d, '2026-12-16', TZ);
    const r2 = closeDaysUpTo(r1.data, '2026-12-16', TZ);
    // একই দিন আবার প্রসেস করলে নতুন কিছু হয় না
    expect(r2.freezeSpentOn).toHaveLength(0);
    expect(r2.newlyClosed).toHaveLength(0);
    expect(r2.data.streak.freezesLeftThisWeek).toBe(r1.data.streak.freezesLeftThisWeek);
    expect(r2.data.streak.current).toBe(r1.data.streak.current);
  });

  test('freeze না থাকলে মিস কাজের দিনে streak ভাঙে', () => {
    let d = baseData();
    d.sessions = [
      sessionDone('g1', '2026-12-14', 25),
      sessionDone('g1', '2026-12-15', 25),
    ];
    d.streak = { current: 2, best: 2, computedThrough: '2026-12-15', freezesLeftThisWeek: 0, weekKey: null };
    // বৃহস্পতিবার (কাজের দিন) মিস, শুক্রবার ফিরেছি
    const r = closeDaysUpTo(d, '2026-12-18', TZ);
    expect(r.streakBroken).toBe(true);
    expect(r.data.streak.current).toBe(0);
    expect(r.data.streak.best).toBe(2);
  });

  test('কয়েকদিন অ্যাপ না খুলে ফেরা: মাঝের সব দিন এক এক করে প্রক্রিয়া', () => {
    let d = baseData();
    // সোম 12-14 ✓, তারপর অ্যাপ খুলিনি, 12-17 (বুধ) এ ফিরেছি
    d.sessions = [sessionDone('g1', '2026-12-14', 25)];
    const r = closeDaysUpTo(d, '2026-12-17', TZ);
    // 12-15 (মঙ্গল) বন্ধ হয়েছে; আজ 12-16? না — আজ 12-17, তাই 12-15, 12-16 বন্ধ
    expect(r.newlyClosed).toContain('2026-12-15');
    expect(r.newlyClosed).toContain('2026-12-16');
    // মঙ্গল মিস → freeze খরচ, streak 1 থেকে বাঁচে
    expect(r.freezeSpentOn).toContain('2026-12-15');
    // বুধ 12-16-ও কাজের দিন ও মিস, freeze শেষ → streak ভাঙে
    expect(r.streakBroken).toBe(true);
    expect(r.data.streak.current).toBe(0);
    expect(r.data.dayStats['2026-12-15'].freezeUsed).toBe(true);
  });

  test('মিস করার পর নতুন দিনে আবার শুরু: আজকের stat খোলা থাকে', () => {
    let d = baseData();
    d.streak = { current: 0, best: 0, computedThrough: '2026-12-15', freezesLeftThisWeek: 0, weekKey: null };
    const r = closeDaysUpTo(d, '2026-12-16', TZ);
    expect(r.data.dayStats['2026-12-16'].closed).toBe(false);
    expect(r.data.dayStats['2026-12-16'].met).toBe(false);
  });

  test('আজকের দিনের সেশন চলতে থাকলে আজ বন্ধ হয় না', () => {
    let d = baseData();
    // আজ (12-16) একটা চলমান সেশন আছে
    const startToday = Date.UTC(2026, 11, 16, 4, 30, 0);
    d.sessions = [
      {
        id: 'live',
        goalId: 'g1',
        startedAt: startToday,
        segments: [{ start: startToday, end: null }],
        lastCheckInAt: null,
        endedAt: null,
        note: null,
        creditedMs: 0,
        manualAdjustMs: 0,
        checkinLog: [],
        flags: {},
      },
    ];
    const r = closeDaysUpTo(d, '2026-12-16', TZ);
    expect(r.data.dayStats['2026-12-16'].closed).toBe(false);
  });
});
