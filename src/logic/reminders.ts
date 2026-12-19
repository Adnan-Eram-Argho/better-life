/**
 * src/logic/reminders.ts — নোটিফিকেশন প্ল্যান (pure)।
 * কী কী নোটিফিকেশন কখন যাবে, তার বিবরণ; scheduling নিজে নয়।
 */

import type { AppData, DayKey } from './types';
import { addDaysToKey, MS } from './time';
import { todayProgress } from './progress';
import { formatDurationBn } from './bn';
import { activeSegment } from './session';

export const CHECKIN_CHANNEL = 'checkins';
export const REMINDER_CHANNEL = 'reminders';
export const SILENT_CHANNEL = 'silent';

export interface PlannedNotification {
  /** ব্যাকএন্ড id — cancel/reschedule-এর জন্য স্থির */
  id: string;
  /** epoch ms */
  fireAt: number;
  title: string;
  body: string;
  channelId: string;
  /** চেক-ইন স্ক্রিনে নিয়ে যাওয়ার লিংক */
  data?: { url?: string; kind?: string; sessionId?: string };
}

/** চলমান সেশনের চেক-ইন শৃঙ্খল: +25, +50, +75... সর্বোচ্চ ৪ ঘণ্টা */
export function plannedCheckinChain(
  data: AppData,
  now: number,
  tz: number
): PlannedNotification[] {
  const s = data.sessions.find((x) => x.endedAt == null);
  if (!s) return [];
  const seg = activeSegment(s);
  if (!seg) return [];
  const checkInMs = data.settings.checkInMinutes * MS.MIN;
  const cap = 4 * MS.HOUR;
  const out: PlannedNotification[] = [];
  const maxK = Math.floor((cap - (now - seg.start)) / checkInMs);
  for (let k = 1; k <= maxK; k++) {
    const dueAt = seg.start + Math.ceil((now - seg.start) / checkInMs + k - 1) * checkInMs;
    if (dueAt <= now) continue;
    const localMin = localMinutes(dueAt, tz);
    const silent = localMin >= 23 * 60 || localMin < 4 * 60;
    out.push({
      id: `checkin-${s.id}-${dueAt}`,
      fireAt: dueAt,
      title: 'ধান কেমন আছে?',
      body: 'এখনো কাজ করছো?',
      channelId: silent ? SILENT_CHANNEL : CHECKIN_CHANNEL,
      data: { url: `/checkin?session=${s.id}`, kind: 'checkin', sessionId: s.id },
    });
  }
  return out;
}

/** সকালের রিমাইন্ডার (সেটিংসে ঠিক করা সময়ে) */
export function plannedMorning(data: AppData, todayKey: DayKey, tz: number): PlannedNotification | null {
  if (!hasAnyGoal(data)) return null;
  const [y, m, d] = todayKey.split('-').map(Number);
  const localMidnight = Date.UTC(y, m - 1, d) - tz * MS.MIN;
  const fireAt = localMidnight + data.settings.morningReminderMin * MS.MIN;
  const localMin = data.settings.morningReminderMin % 1440;
  void localMin;
  return {
    id: 'morning-reminder',
    fireAt,
    title: 'শুভ সকাল!',
    body: 'আজকের ধান ক্ষেত তোমার অপেক্ষায়। এক ট্যাপে শুরু করো।',
    channelId: REMINDER_CHANNEL,
    data: { url: '/', kind: 'morning' },
  };
}

/** রাতের রিমাইন্ডার — লক্ষ্য বাকি থাকলে "আজ আর X মিনিট বাকি" */
export function plannedEvening(data: AppData, todayKey: DayKey, tz: number): PlannedNotification | null {
  if (!hasAnyGoal(data)) return null;
  const [y, m, d] = todayKey.split('-').map(Number);
  const localMidnight = Date.UTC(y, m - 1, d) - tz * MS.MIN;
  const fireAt = localMidnight + data.settings.eveningReminderMin * MS.MIN;
  const p = todayProgress(data, todayKey, tz);
  const remainMs = Math.max(0, p.timerTargetMs - p.timerDoneMs);
  const title = 'সন্ধ্যার আলো';
  let body: string;
  if (p.allMet) {
    body = 'আজকের লক্ষ্য পূরণ! ক্ষেত সোনালি হয়ে গেছে। বিশ্রাম নাও।';
  } else if (p.timerTargetMs > 0 && remainMs > 0) {
    body = `আজ আর ${formatDurationBn(remainMs)} বাকি। ছোট্ট একটা সেশন দিয়ে দিনটা সুন্দর করো।`;
  } else {
    body = 'আজকের টিকগুলো দেয়া হয়নি। রাত হয়ে গেছে, কাল আবার নতুন দিন।';
  }
  return {
    id: 'evening-reminder',
    fireAt,
    title,
    body,
    channelId: REMINDER_CHANNEL,
    data: { url: '/', kind: 'evening' },
  };
}

/** রাত ১১টার পরে কোনো শব্দ-ওয়ালা নোটিফিকেশন নয় */
export function isQuietHour(localMin: number): boolean {
  return localMin >= 23 * 60 || localMin < 4 * 60;
}

function hasAnyGoal(data: AppData): boolean {
  return data.goals.some((g) => g.archivedAt == null);
}

function localMinutes(ts: number, tz: number): number {
  const local = new Date(ts + tz * MS.MIN);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/**
 * অ্যাপ খোলার সময় নতুন করে শিডিউল করার পরিকল্পনা:
 * চলমান সেশনের চেক-ইন শৃঙ্খল + আজকের সকাল/সন্ধ্যা রিমাইন্ডার (ভবিষ্যতের হলে)।
 * ফোন রিবুটে শিডিউল হারালে এটাই আবার গুছিয়ে দেয়।
 */
export function planAllForOpen(
  data: AppData,
  now: number,
  todayKey: DayKey,
  tz: number
): PlannedNotification[] {
  const out = [...plannedCheckinChain(data, now, tz)];
  const morning = plannedMorning(data, todayKey, tz);
  if (morning && morning.fireAt > now) out.push(morning);
  const evening = plannedEvening(data, todayKey, tz);
  if (evening && evening.fireAt > now) out.push(evening);
  return out;
}

/** প্রগ্রেস বদলালে রাতের নোটিফিকেশন নতুন বার্তা দিয়ে আবার শিডিউল */
export function refreshEveningReminder(
  data: AppData,
  now: number,
  todayKey: DayKey,
  tz: number
): PlannedNotification | null {
  const ev = plannedEvening(data, todayKey, tz);
  if (!ev) return null;
  if (ev.fireAt <= now) return null;
  return ev;
}

/** টেস্ট নোটিফিকেশন (সেটিংসের পরীক্ষা বাটন) */
export function plannedTest(now: number): PlannedNotification {
  return {
    id: 'test-notification',
    fireAt: now + 10_000,
    title: 'পরীক্ষা সফল!',
    body: 'নোটিফিকেশন ঠিকমতো আসছে। ধান ক্ষেত তোমার সাথে আছে।',
    channelId: REMINDER_CHANNEL,
    data: { url: '/', kind: 'test' },
  };
}
