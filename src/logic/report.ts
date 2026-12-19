/**
 * src/logic/report.ts — আজকের রিপোর্ট টেক্সট (share sheet-এর জন্য)।
 */

import type { AppData, DayKey } from './types';
import { formatDateBn, toBnDigits, weekdayNameBn } from './bn';
import { todayProgress } from './progress';
import { levelFor, totalGrains } from './grains';

export function buildDailyReport(data: AppData, todayKey: DayKey, tz: number): string {
  const p = todayProgress(data, todayKey, tz);
  const grains = totalGrains(data.ledger);
  const level = levelFor(grains);
  const lines: string[] = [];
  lines.push(`🌾 ধান ক্ষেত — ${weekdayNameBn(todayKey)}, ${formatDateBn(todayKey)}`);
  lines.push('');
  for (const g of p.goals) {
    if (g.goal.type === 'TIMER') {
      const doneMin = Math.floor(g.done / 60_000);
      const mark = g.met ? '✅' : '⬜';
      lines.push(`${mark} ${g.goal.title}: ${toBnDigits(doneMin)}/${toBnDigits(g.goal.target)} মিনিট`);
    } else if (g.goal.type === 'DAILY_CHECK') {
      const mark = g.met ? '✅' : '⬜';
      lines.push(`${mark} ${g.goal.title}`);
    } else {
      const mark = g.met ? '✅' : '⬜';
      lines.push(`${mark} ${g.goal.title}: ${toBnDigits(g.done)}/${toBnDigits(g.goal.target)}`);
    }
  }
  lines.push('');
  const totalMin = Math.floor(p.timerDoneMs / 60_000);
  lines.push(`মোট সময়: ${toBnDigits(totalMin)} মিনিট`);
  lines.push(`সোনালি দানা: ${toBnDigits(grains)} (${level.title})`);
  lines.push(`Streak: ${toBnDigits(data.streak.current)} দিন`);
  return lines.join('\n');
}
