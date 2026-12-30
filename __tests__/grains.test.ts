/**
 * __tests__/grains.test.ts — তারা, ledger unique key, surprise রোল, লেভেল।
 */

import {
  appendLedger,
  blockEntriesForSession,
  rollSurprise,
  totalGrains,
  levelFor,
  LEVELS,
} from '../src/logic/grains';
import type { AppData, LedgerEntry, Session } from '../src/logic/types';
import { DEFAULT_SETTINGS } from '../src/logic/types';
import { MS } from '../src/logic/time';
import { defaultData } from '../src/storage/db';

const TZ = 360;
const S = { ...DEFAULT_SETTINGS };

describe('ledger unique key (ডাবল তারা আটকানো)', () => {
  test('একই key দুইবার যোগ হয় না', () => {
    const e1: LedgerEntry = { key: 'session:s1:block1', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 1 };
    const e2: LedgerEntry = { key: 'session:s1:block1', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 2 };
    const { ledger, added } = appendLedger([], [e1, e2]);
    expect(ledger).toHaveLength(1);
    expect(added).toHaveLength(1);
    expect(totalGrains(ledger)).toBe(1);
  });

  test('আলাদা key দুটোই যোগ হয়', () => {
    const e1: LedgerEntry = { key: 'session:s1:block1', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 1 };
    const e2: LedgerEntry = { key: 'session:s1:block2', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 2 };
    const { ledger } = appendLedger([e1], [e2]);
    expect(ledger).toHaveLength(2);
  });

  test('session দুইবার প্রসেস করলেও তারা বাড়ে না', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const s: Session = {
      id: 's1',
      goalId: 'g1',
      startedAt: start,
      segments: [{ start, end: start + 80 * MS.MIN }],
      lastCheckInAt: start + 50 * MS.MIN,
      endedAt: start + 80 * MS.MIN,
      note: null,
      creditedMs: 80 * MS.MIN,
      manualAdjustMs: 0,
      checkinLog: [start + 25 * MS.MIN, start + 50 * MS.MIN],
      flags: {},
    };
    const entries = blockEntriesForSession(s, S, TZ);
    expect(entries).toHaveLength(3); // 80/25 = 3.2 → 3 ব্লক
    // প্রথমবার
    const r1 = appendLedger([], entries);
    expect(r1.added).toHaveLength(3);
    // আবার একই সেশন প্রসেস (যেমন রিফ্রেশে)
    const r2 = appendLedger(r1.ledger, entries);
    expect(r2.added).toHaveLength(0);
    expect(totalGrains(r2.ledger)).toBe(3);
  });

  test('manual সময়ের তারা অর্ধেক (50 মিনিট ম্যানুয়াল → ১ তারা)', () => {
    const start = Date.UTC(2026, 11, 19, 4, 0, 0);
    const s: Session = {
      id: 's2',
      goalId: 'g1',
      startedAt: start,
      segments: [{ start, end: start + 10 * MS.MIN }],
      lastCheckInAt: null,
      endedAt: start + 10 * MS.MIN,
      note: null,
      creditedMs: 60 * MS.MIN,
      manualAdjustMs: 50 * MS.MIN,
      checkinLog: [],
      flags: { manual: true },
    };
    const entries = blockEntriesForSession(s, S, TZ);
    // auto 10 মিনিট → 0 ব্লক; manual 50/2=25 → 1 ব্লক
    expect(entries.filter((e) => e.meta?.manual)).toHaveLength(1);
    expect(entries).toHaveLength(1);
  });
});

describe('surprise রোল', () => {
  test('একই seed-এ সবসময় একই ফলাফল (রিফ্রেশে বদলায় না)', () => {
    const a = rollSurprise('surprise-s1');
    const b = rollSurprise('surprise-s1');
    expect(a).toBe(b);
  });

  test('মান সবসময় ০-২', () => {
    for (let i = 0; i < 200; i++) {
      const v = rollSurprise(`surprise-x${i}`);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(2);
    }
  });

  test('বিভিন্ন seed-এ ০,১,২ সবই আসে', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 100; i++) seen.add(rollSurprise(`surprise-y${i}`));
    expect(seen.has(0)).toBe(true);
    expect(seen.has(1)).toBe(true);
    expect(seen.has(2)).toBe(true);
  });
});

describe('লেভেল', () => {
  test('মোট তারা অনুযায়ী উপাধি', () => {
    expect(levelFor(0).title).toBe('নতুন মুখ');
    expect(levelFor(25).title).toBe('চেনা মুখ');
    expect(levelFor(80).title).toBe('বন্ধু');
    expect(levelFor(180).title).toBe('ভালো বন্ধু');
    expect(levelFor(600).title).toBe('আপনজন');
    expect(levelFor(5000).title).toBe('মিনির সবচেয়ে আপন');
  });

  test('LEVELS ক্রমবাহী', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].min).toBeGreaterThan(LEVELS[i - 1].min);
    }
  });
});

describe('তারা কখনো কমে না', () => {
  test('ledger শুধু append হয়', () => {
    const data: AppData = defaultData(0);
    const e1: LedgerEntry = { key: 'k1', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 1 };
    const { ledger } = appendLedger(data.ledger, [e1]);
    expect(totalGrains(ledger)).toBeGreaterThanOrEqual(totalGrains(data.ledger));
  });
});
