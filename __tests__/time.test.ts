/**
 * __tests__/time.test.ts — dayKey, সপ্তাহ, বাংলা ফরম্যাট।
 */

import { dayKeyOf, daysBetweenKeys, addDaysToKey, weekKeyOf, weekDaysOf, splitMinutes } from '../src/logic/time';
import { toBnDigits, formatDurationBn, formatClockBn, formatTimeBn } from '../src/logic/bn';
import { DEFAULT_SETTINGS } from '../src/logic/types';

const TZ = 360; // ঢাকা UTC+6 (getTimezoneOffset নেগেটিভ, আমাদের কনভেনশনে +360)

describe('dayKeyOf', () => {
  test('দুপুরের সময় আজকের dayKey', () => {
    // 2026-12-19 12:00 ঢাকা = 06:00 UTC
    const ts = Date.UTC(2026, 11, 19, 6, 0, 0);
    expect(dayKeyOf(ts, 4, TZ)).toBe('2026-12-19');
  });

  test('রাত ২টার কাজ আগের দিনের হিসাবে (dayStartHour=4)', () => {
    // 2026-12-20 02:00 ঢাকা → 2026-12-19-এর দিন
    const ts = Date.UTC(2026, 11, 19, 20, 0, 0);
    expect(dayKeyOf(ts, 4, TZ)).toBe('2026-12-19');
  });

  test('ভোর ৪টা পেরোলে নতুন দিন (dayStartHour=4)', () => {
    // 2026-12-20 04:00 ঢাকা = 2026-12-19 22:00 UTC
    const ts = Date.UTC(2026, 11, 19, 22, 0, 0);
    expect(dayKeyOf(ts, 4, TZ)).toBe('2026-12-20');
  });

  test('ভোর ৩:৫৯ এখনো আগের দিন', () => {
    const ts = Date.UTC(2026, 11, 19, 21, 59, 0);
    expect(dayKeyOf(ts, 4, TZ)).toBe('2026-12-19');
  });

  test('dayStartHour=0 হলে মাঝরাতেই দিন বদল', () => {
    // 2026-12-20 00:30 ঢাকা
    const ts = Date.UTC(2026, 11, 19, 18, 30, 0);
    expect(dayKeyOf(ts, 0, TZ)).toBe('2026-12-20');
  });

  test('dayStartHour=4 হলে রাত ৩:৩০ এখনো আগের দিন', () => {
    const ts = Date.UTC(2026, 11, 19, 21, 30, 0);
    expect(dayKeyOf(ts, 4, TZ)).toBe('2026-12-19');
  });
});

describe('সপ্তাহ হিসাব', () => {
  test('daysBetweenKeys', () => {
    expect(daysBetweenKeys('2026-12-13', '2026-12-19')).toBe(6);
    expect(daysBetweenKeys('2026-12-19', '2026-12-19')).toBe(0);
  });

  test('addDaysToKey মাসের শেষে', () => {
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToKey('2027-01-01', -1)).toBe('2026-12-31');
  });

  test('weekKeyOf সোমবার-শুরু', () => {
    // 2026-12-19 শনিবার; সপ্তাহ 2026-12-14 (সোম) শুরু
    expect(weekKeyOf('2026-12-14')).toBe(weekKeyOf('2026-12-19'));
    expect(weekKeyOf('2026-12-13')).not.toBe(weekKeyOf('2026-12-14'));
  });

  test('weekDaysOf ৭ দিন দেয়', () => {
    const days = weekDaysOf('2026-12-19');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-12-14');
    expect(days[6]).toBe('2026-12-20');
  });
});

describe('বাংলা ফরম্যাট', () => {
  test('toBnDigits', () => {
    expect(toBnDigits(0)).toBe('০');
    expect(toBnDigits(123)).toBe('১২৩');
    expect(toBnDigits('45')).toBe('৪৫');
  });

  test('formatDurationBn', () => {
    expect(formatDurationBn(25 * 60_000)).toBe('২৫ মি');
    expect(formatDurationBn(60 * 60_000)).toBe('১ ঘ');
    expect(formatDurationBn(90 * 60_000)).toBe('১ ঘ ৩০ মি');
  });

  test('formatClockBn', () => {
    expect(formatClockBn(0)).toBe('০০:০০:০০');
    expect(formatClockBn(3_723_000)).toBe('০১:০২:০৩');
  });

  test('formatTimeBn সময়ের নাম', () => {
    expect(formatTimeBn(6 * 60 + 30)).toContain('সকাল');
    expect(formatTimeBn(23 * 60)).toContain('রাত');
  });

  test('splitMinutes', () => {
    expect(splitMinutes(95 * 60_000)).toEqual({ hours: 1, minutes: 35 });
  });
});

describe('ডিফল্ট সেটিংস', () => {
  test('স্পেক অনুযায়ী', () => {
    expect(DEFAULT_SETTINGS.dayStartHour).toBe(4);
    expect(DEFAULT_SETTINGS.checkInMinutes).toBe(25);
    expect(DEFAULT_SETTINGS.graceMinutes).toBe(5);
    expect(DEFAULT_SETTINGS.workDaysPerWeek).toBe(5);
  });
});
