/**
 * src/logic/streak.ts — streak, freeze টোকেন, lazy day-close।
 *
 * ব্যাকগ্রাউন্ড কাজ নেই, তাই দিন বন্ধ হয় অ্যাপ খোলার সময় lazily।
 * এটা idempotent: একই দিন দুইবার বন্ধ হলেও freeze দুইবার খরচ হবে না।
 * কয়েকদিন অ্যাপ না খুললে মাঝের সব দিন এক এক করে নিয়ম মেনে প্রক্রিয়া হয়।
 */

import type { AppData, CheckIn, DayKey, DayStat, Goal, Settings, StreakState } from './types';
import { addDaysToKey, dayKeyOf, MS, weekKeyOf } from './time';
import { creditedMsByDay } from './grains';

/** প্রতি সপ্তাহে ১টা freeze টোকেন */
export const FREEZES_PER_WEEK = 1;

/** সপ্তাহের কাজের দিনের সংখ্যা (সেটিংস থেকে, ১-৭ clamp) */
export function effectiveWorkDays(settings: Settings): number {
  return Math.min(7, Math.max(1, Math.round(settings.workDaysPerWeek)));
}

/** dayKey → সোম=0 .. রবি=6 */
export function dowOfKey(dayKey: DayKey): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/**
 * একটা dayKey কি সেই সপ্তাহের কাজের দিন?
 * সপ্তাহে প্রথম N দিন (সোমবার থেকে) কাজের দিন, বাকিটা বিশ্রাম —
 * streak ভাঙে না। (কোন নির্দিষ্ট দিন বিশ্রাম তা ঠিক করতে হয় না।)
 */
export function isWorkDay(dayKey: DayKey, settings: Settings): boolean {
  return dowOfKey(dayKey) < effectiveWorkDays(settings);
}

/** গোলটি ঐ দিনে সক্রিয় কি না (activeFrom-এর দিন থেকে) */
export function goalActiveOnDay(g: Goal, dayKey: DayKey, settings: Settings, tz: number): boolean {
  if (g.archivedAt != null) {
    // archive-এর দিন পর্যন্ত গণনায় থাকবে
    const endDay = dayKeyOf(g.archivedAt, settings.dayStartHour, tz);
    if (dayKey > endDay) return false;
  }
  const startDay = dayKeyOf(g.activeFrom, settings.dayStartHour, tz);
  return dayKey >= startDay;
}

/** DAILY_CHECK-এর সময়-জানালার ভেতরে কি না (জানালা না থাকলে সবসময়) */
export function checkinInWindow(c: CheckIn, g: Goal, tz: number): boolean {
  if (c.edited) return true; // "আজকের সংশোধন": নিজে বলেছে সময়মতো করেছিল
  if (g.windowStartMin == null || g.windowEndMin == null) return true;
  const local = new Date(c.timestamp + tz * MS.MIN);
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes();
  const s = g.windowStartMin;
  const e = g.windowEndMin;
  return s <= e ? mins >= s && mins <= e : mins >= s || mins <= e; // রাত জুড়ে জানালা
}

export interface DayGoalStatus {
  goal: Goal;
  done: number;
  met: boolean;
  unit: 'ms' | 'count';
}

/** একটা দিনের প্রতিটি সক্রিয় গোলের অবস্থা */
export function dayGoalStatuses(
  data: AppData,
  dayKey: DayKey,
  tz: number
): DayGoalStatus[] {
  const out: DayGoalStatus[] = [];
  for (const g of data.goals) {
    if (!goalActiveOnDay(g, dayKey, data.settings, tz)) continue;
    if (g.type === 'TIMER') {
      // শুধু এই গোলের সেশন; নইলে সব টাইমার গোলে একই সময় দেখাত
      const own = data.sessions.filter((s) => s.goalId === g.id);
      const ms = creditedMsByDay(own, data.settings, tz).get(dayKey) ?? 0;
      out.push({ goal: g, done: ms, met: ms >= g.target * MS.MIN, unit: 'ms' });
    } else if (g.type === 'DAILY_CHECK') {
      const done = data.checkins.some(
        (c) => c.goalId === g.id && c.dayKey === dayKey && checkinInWindow(c, g, tz)
      );
      out.push({ goal: g, done: done ? 1 : 0, met: done, unit: 'count' });
    } else {
      const cnt = data.checkins.filter(
        (c) => c.goalId === g.id && c.dayKey === dayKey && checkinInWindow(c, g, tz)
      ).length;
      out.push({ goal: g, done: cnt, met: cnt >= g.target, unit: 'count' });
    }
  }
  return out;
}

/** দিন পূরণ হলো কি না — সব সক্রিয় গোল পূরণ হলে পূরণ */
export function dayMet(data: AppData, dayKey: DayKey, tz: number): { met: boolean; anyGoal: boolean } {
  // দৈনিক সময় ঠিক করা থাকলে সেটাই দিনের একমাত্র শর্ত
  const target = data.settings.dailyTargetMin;
  if (target != null) {
    const ms = creditedMsByDay(data.sessions, data.settings, tz).get(dayKey) ?? 0;
    return { met: ms >= target * MS.MIN, anyGoal: true };
  }
  const st = dayGoalStatuses(data, dayKey, tz);
  if (st.length === 0) return { met: false, anyGoal: false };
  return { met: st.every((s) => s.met), anyGoal: true };
}

/**
 * আজকের আগ পর্যন্ত সব দিন বন্ধ করো। pure: নতুন AppData ফেরত।
 *
 * নিয়ম:
 * - আজকের দিন বন্ধ হয় না (এখনো চলছে)।
 * - কাজের দিন মিস + freeze থাকলে freeze খরচ, streak বাঁচে।
 * - কাজের দিন মিস + freeze নেই → streak 0।
 * - বিশ্রামের দিন / গোল-নেই দিন → streak অক্ষত।
 * - closed dayStat আবার প্রক্রিয়া হয় না (idempotent)।
 */
export function closeDaysUpTo(
  data: AppData,
  todayKey: DayKey,
  tz: number
): { data: AppData; newlyClosed: DayKey[]; freezeSpentOn: DayKey[]; streakBroken: boolean } {
  const streak: StreakState = { ...data.streak };
  const dayStats: Record<DayKey, DayStat> = { ...data.dayStats };
  const newlyClosed: DayKey[] = [];
  const freezeSpentOn: DayKey[] = [];
  let streakBroken = false;

  // শুরুর দিন: computedThrough-এর পরের দিন, নাহলে সবচেয়ে পুরনো প্রাসঙ্গিক দিন
  let cursor: DayKey;
  if (streak.computedThrough) {
    cursor = addDaysToKey(streak.computedThrough, 1);
  } else {
    cursor = oldestRelevantDay(data, todayKey, tz);
  }

  let guard = 0;
  while (cursor < todayKey && guard < 400) {
    guard++;
    if (dayStats[cursor]?.closed) {
      streak.computedThrough = cursor;
      cursor = addDaysToKey(cursor, 1);
      continue;
    }

    // সপ্তাহ বদলালে freeze টোকেন রিসেট
    const wk = weekKeyOf(cursor);
    if (streak.weekKey !== wk) {
      streak.weekKey = wk;
      streak.freezesLeftThisWeek = FREEZES_PER_WEEK;
    }

    const { met, anyGoal } = dayMet(data, cursor, tz);
    const workDay = isWorkDay(cursor, data.settings);
    let freezeUsed = false;

    if (workDay && anyGoal && !met) {
      if (streak.freezesLeftThisWeek > 0) {
        streak.freezesLeftThisWeek -= 1;
        freezeUsed = true;
        freezeSpentOn.push(cursor);
      } else {
        if (streak.current > 0) streakBroken = true;
        streak.current = 0;
      }
    }

    if (met && anyGoal) {
      streak.current += 1;
      if (streak.current > streak.best) streak.best = streak.current;
    }

    dayStats[cursor] = buildDayStat(data, cursor, met && anyGoal, freezeUsed, tz, true);
    newlyClosed.push(cursor);
    streak.computedThrough = cursor;
    cursor = addDaysToKey(cursor, 1);
  }

  // আজকের (খোলা) stat রাখা — প্রগ্রেস দেখানোর জন্য; খালি থাকলে তৈরি
  if (!dayStats[todayKey]) {
    const { met, anyGoal } = dayMet(data, todayKey, tz);
    dayStats[todayKey] = buildDayStat(data, todayKey, met && anyGoal, false, tz, false);
  }

  return {
    data: { ...data, streak, dayStats },
    newlyClosed,
    freezeSpentOn,
    streakBroken,
  };
}

function buildDayStat(
  data: AppData,
  dayKey: DayKey,
  met: boolean,
  freezeUsed: boolean,
  tz: number,
  closed: boolean
): DayStat {
  const credited = creditedMsByDay(data.sessions, data.settings, tz);
  const goalSnapshots: DayStat['goalSnapshots'] = {};
  for (const st of dayGoalStatuses(data, dayKey, tz)) {
    goalSnapshots[st.goal.id] = {
      title: st.goal.title,
      type: st.goal.type,
      target: st.goal.target,
      done: st.done,
      doneUnit: st.unit,
      met: st.met,
    };
  }
  return {
    dayKey,
    goalSnapshots,
    totalCreditedMs: credited.get(dayKey) ?? 0,
    ...(data.settings.dailyTargetMin != null ? { targetMs: data.settings.dailyTargetMin * MS.MIN } : {}),
    met,
    freezeUsed,
    closed,
  };
}

function oldestRelevantDay(data: AppData, todayKey: DayKey, tz: number): DayKey {
  let oldest = addDaysToKey(todayKey, -1);
  const consider = (ts: number) => {
    const dk = dayKeyOf(ts, data.settings.dayStartHour, tz);
    if (dk < oldest) oldest = dk;
  };
  for (const g of data.goals) consider(g.activeFrom);
  for (const s of data.sessions) consider(s.startedAt);
  return oldest;
}
