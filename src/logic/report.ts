/**
 * src/logic/report.ts — আজকের রিপোর্ট টেক্সট (share sheet-এর জন্য)।
 */

import type { AppData, DayKey } from './types';
import { formatDateBn, formatDurationBn, toBnDigits, weekdayNameBn } from './bn';
import { todayProgress } from './progress';
import { levelFor, totalGrains } from './grains';

export function buildDailyReport(data: AppData, todayKey: DayKey, tz: number): string {
  const p = todayProgress(data, todayKey, tz);
  const grains = totalGrains(data.ledger);
  const level = levelFor(grains);
  const lines: string[] = [];
  lines.push(`🐱 Better Life: ${weekdayNameBn(todayKey)}, ${formatDateBn(todayKey)}`);
  lines.push('');
  for (const g of p.goals) {
    if (g.goal.type === 'TIMER') {
      const doneMin = Math.floor(g.done / 60_000);
      const mark = g.met ? '✅' : '⬜';
      if (data.settings.dailyTargetMin != null) {
        // লক্ষ্যটা পুরো দিনের, তাই কাজ ধরে শুধু কতক্ষণ হলো
        if (doneMin > 0) lines.push(`• ${g.goal.title}: ${formatDurationBn(g.done)}`);
      } else lines.push(`${mark} ${g.goal.title}: ${toBnDigits(doneMin)}/${toBnDigits(g.goal.target)} মিনিট`);
    } else if (g.goal.type === 'DAILY_CHECK') {
      const mark = g.met ? '✅' : '⬜';
      lines.push(`${mark} ${g.goal.title}`);
    } else {
      const mark = g.met ? '✅' : '⬜';
      lines.push(`${mark} ${g.goal.title}: ${toBnDigits(g.done)}/${toBnDigits(g.goal.target)}`);
    }
  }
  lines.push('');
  const target = p.timerTargetMs > 0 ? ` / ${formatDurationBn(p.timerTargetMs)}` : '';
  lines.push(`${p.allMet ? '✅' : '⏳'} মোট সময়: ${formatDurationBn(p.timerDoneMs)}${target}`);
  lines.push(`মাছ: ${toBnDigits(grains)} (${level.title})`);
  lines.push(`Streak: ${toBnDigits(data.streak.current)} দিন`);
  return lines.join('\n');
}

/** দিনের শুরুতে বন্ধুকে পাঠানোর প্রতিশ্রুতি */
export function buildPromise(data: AppData): string {
  const t = data.settings.dailyTargetMin;
  const amount = t ? formatDurationBn(t * 60_000) : 'কিছুটা সময়';
  return `আজ আমি ${amount} মন দিয়ে কাজ করব। রাতে তোমাকে রিপোর্ট পাঠাব, না পাঠালে জিজ্ঞেস কোরো! 🐱`;
}
