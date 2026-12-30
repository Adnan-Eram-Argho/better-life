/**
 * src/logic/rewards.ts — দিনের ও সপ্তাহের বোনাস (pure, idempotent)।
 * প্রতিটি পরিবর্তনের পরে চালানো হয়; ledger-এর unique key ডাবল মাছ আটকায়।
 */

import type { AppData, DayKey, LedgerEntry } from './types';
import {
  appendLedger,
  CHECK_GOAL_GRAINS,
  COUNT_GOAL_GRAINS,
  DAILY_GOAL_BONUS,
  WEEKLY_BONUS,
} from './grains';
import { dayGoalStatuses, dayMet, effectiveWorkDays } from './streak';
import { weekDaysOf, weekKeyOf } from './time';

export function dailyKey(dayKey: DayKey): string {
  return `daily:${dayKey}:all`;
}

export function settleRewards(
  data: AppData,
  todayKey: DayKey,
  tz: number,
  now: number
): { data: AppData; harvested: boolean } {
  const statuses = dayGoalStatuses(data, todayKey, tz);
  const entries: LedgerEntry[] = [];
  for (const st of statuses) {
    if (!st.met) continue;
    if (st.goal.type === 'DAILY_CHECK') {
      entries.push({ key: `check:${st.goal.id}:${todayKey}`, dayKey: todayKey, kind: 'checkGoal', amount: CHECK_GOAL_GRAINS, at: now });
    } else if (st.goal.type === 'COUNT') {
      entries.push({ key: `count:${st.goal.id}:${todayKey}`, dayKey: todayKey, kind: 'countGoal', amount: COUNT_GOAL_GRAINS, at: now });
    }
  }
  const day = dayMet(data, todayKey, tz);
  if (day.anyGoal && day.met) {
    entries.push({ key: dailyKey(todayKey), dayKey: todayKey, kind: 'dailyGoal', amount: DAILY_GOAL_BONUS, at: now });
    const metDays = weekDaysOf(todayKey).filter((d) => d === todayKey || data.dayStats[d]?.met).length;
    if (metDays >= effectiveWorkDays(data.settings)) {
      entries.push({ key: `weekly:${weekKeyOf(todayKey)}`, dayKey: todayKey, kind: 'weeklyGoal', amount: WEEKLY_BONUS, at: now });
    }
  }
  const { ledger, added } = appendLedger(data.ledger, entries);
  if (added.length === 0) return { data, harvested: false };
  return { data: { ...data, ledger }, harvested: added.some((e) => e.kind === 'dailyGoal') };
}
