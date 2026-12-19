/**
 * src/logic/goalChecks.ts — গোল-সংক্রান্ত ছোট pure সাহায্যকারী।
 */

import type { AppData, DayKey, Goal } from './types';
import { dayGoalStatuses } from './streak';

/** আজ ঐ গোল পূরণ হয়েছে কি না */
export function goalMetForToday(data: AppData, goalId: string, todayKey: DayKey, tz: number): boolean {
  const st = dayGoalStatuses(data, todayKey, tz).find((s) => s.goal.id === goalId);
  return st?.met ?? false;
}

/** গোলের আজকের অবস্থা লেবেল (Home/গোল স্ক্রিনে) */
export function goalStatusLabel(g: Goal, done: number): string {
  if (g.type === 'TIMER') {
    return `${Math.floor(done / 60000)}/${g.target} মিনিট`;
  }
  return `${done}/${g.target}`;
}
