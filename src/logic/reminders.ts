/**
 * src/logic/reminders.ts — নোটিফিকেশন প্ল্যান (pure)।
 *
 * মূল কাজ: দৈনিক সময়টা পূরণ করানো।
 *  ১. বেঁধে দেওয়া সময়ে "বসো" অ্যালার্ম (যদি ৯টা বাজে, তবে টেবিলে বসব)
 *  ২. না বসলে আবার ডাক, তারপর ঘণ্টায় একবার, লক্ষ্য পূরণ বা রাত ১১টা পর্যন্ত
 *  ৩. বিরতি শেষ হলে ফেরানো
 *  ৪. শেষ সুযোগ: এর পরে বসলে আজকের লক্ষ্য আর ধরা যাবে না
 *  ৫. কাজের মাঝে চেক-ইন
 *
 *  ৬. নামাজের সময় (চালু থাকলে): কাজ চলুক বা লক্ষ্য পূরণ হোক, ঠিক মিনিটে
 *
 * ডাকের অর্ধেক আসে মিনির গলায়, তার খিদে অনুযায়ী (cat.ts)।
 * সামনের PLAN_DAYS দিন আগেই বসানো থাকে, তাই অ্যাপ না খুললেও ডাক আসে।
 * বার্তা কখনো দোষ দেয় না; শুধু পরের ছোট ধাপটা বলে।
 */

import type { AppData, DayKey, PushLevel, Session } from './types';
import { addDaysToKey, MS } from './time';
import { runningSession, todayProgress } from './progress';
import { formatDurationBn, formatTimeBn, toBnDigits } from './bn';
import { catCall, hungerDays } from './cat';
import { PRAYERS, prayerUntil } from './prayers';
import { dowOfKey } from './streak';
import { activeSegment, localMinutesOfDay, planCheckInChain, reconcileSession } from './session';

// চ্যানেলের importance একবার তৈরি হলে বদলানো যায় না, তাই নতুন id
export const START_CHANNEL = 'start-v2';
export const CHECKIN_CHANNEL = 'checkin-v2';
export const REMINDER_CHANNEL = 'reminder-v2';
export const SILENT_CHANNEL = 'quiet-v2';
export const ONGOING_CHANNEL = 'ongoing-v2';
export const PRAYER_CHANNEL = 'prayer-v1';

export const PLAN_DAYS = 14;
/** এই কয়দিন পুরো জোরে; তারপর শুধু শুরুর ও রাতের ডাক, নইলে চোখ সয়ে যায় */
const FULL_DAYS = 3;
export const QUIET_FROM = 23 * 60;

/** শুরুর সময়ের কত মিনিট পরে আবার ডাকবে */
const FOLLOW_UPS: Record<PushLevel, number[]> = {
  soft: [],
  medium: [10, 30],
  strong: [5, 15, 30, 50],
};
/** বিরতি শেষ হওয়ার কত মিনিট পরে আবার */
const BREAK_FOLLOW_UPS: Record<PushLevel, number[]> = {
  soft: [0],
  medium: [0, 5],
  strong: [0, 3, 8, 20],
};
const PULSE_EVERY = 60;
const MIN_GAP = 10;

export type ReminderKind = 'start' | 'nudge' | 'break' | 'last' | 'evening' | 'checkin' | 'prayer' | 'test';

export interface PlannedNotification {
  /** cancel/reschedule-এর জন্য স্থির id */
  id: string;
  fireAt: number;
  title: string;
  body: string;
  channelId: string;
  /** ঠিক মিনিটে বাজা জরুরি (ব্যাটারি সেভার যেন না আটকায়) */
  exact?: boolean;
  /** নোটিফিকেশনের গায়ের বাটন */
  category?: 'start' | 'checkin';
  data: { url: string; kind: ReminderKind };
}

type Msg = [string, string];

const FOLLOW_MSG: Msg[] = [
  ['শুধু ৫ মিনিট', 'বসে টাইমারটা চালাও। ৫ মিনিট পর থামতে চাইলে থেমো।'],
  ['বই বা ল্যাপটপটা খোলো', 'এখনকার কাজ এইটুকুই। বাকিটা পরে ভাবা যাবে।'],
  ['ফোনটা এক হাতে, শুরুটা এক ট্যাপে', 'মন না চাইলেও চলবে। আগে বসো, মন পরে আসবে।'],
  ['এখনো সময় আছে', 'দেরি হয়েছে তাতে কিছু না। এখন থেকে শুরু করলেই হলো।'],
];
const PULSE_MSG: Msg[] = [
  ['এখন কী করছ?', 'যা-ই করো, ৫ মিনিটের জন্য কাজে ফেরা যায়।'],
  ['ছোট করে ফেরো', 'সবচেয়ে সহজ অংশটা দিয়ে শুরু করো।'],
  ['উঠে টেবিলে যাও', 'শুধু জায়গা বদলালেই অর্ধেক কাজ হয়ে যায়।'],
];

function atMinute(dayKey: DayKey, minute: number, tz: number): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - tz * MS.MIN + minute * MS.MIN;
}

/** চলমান সেশনের চেক-ইন: +২৫, +৫০... সর্বোচ্চ ৪ ঘণ্টা; রাত ১১টার পরে নীরব */
export function plannedCheckinChain(data: AppData, now: number, tz: number): PlannedNotification[] {
  const s = runningSession(data);
  const seg = s ? activeSegment(s) : null;
  if (!s || !seg || reconcileSession(s, now, data.settings).status !== 'running') return [];
  return planCheckInChain(s.id, seg.start, now, data.settings, tz).map((due) => ({
    id: `checkin-${due.dueAt}`,
    fireAt: due.dueAt,
    title: 'এখনো কাজ করছো?',
    body: 'এক ট্যাপে জানাও, সময়টা গোনা থাকবে আর মিনি একটা মাছ পাবে।',
    channelId: due.silent ? SILENT_CHANNEL : CHECKIN_CHANNEL,
    exact: true,
    category: 'checkin' as const,
    data: { url: '/checkin', kind: 'checkin' as const },
  }));
}

/** বিরতিতে থাকলে সেটা কখন শুরু হয়েছে */
export function pausedSince(s: Session | null): number | null {
  if (!s || s.endedAt != null || activeSegment(s)) return null;
  return s.segments[s.segments.length - 1]?.end ?? null;
}

function plannedBreakEnd(data: AppData, now: number, tz: number): PlannedNotification[] {
  const since = pausedSince(runningSession(data));
  if (since == null) return [];
  const { breakMinutes, pushLevel } = data.settings;
  return BREAK_FOLLOW_UPS[pushLevel]
    .map((extra, i): PlannedNotification => ({
      id: `break-${since}-${extra}`,
      fireAt: since + (breakMinutes + extra) * MS.MIN,
      title: i === 0 ? 'বিরতি শেষ, ফিরে এসো' : 'কাজটা তোমার জন্য থেমে আছে',
      body: i === 0 ? 'এক ট্যাপে আবার শুরু।' : 'আর মাত্র ৫ মিনিট করলেও চলবে।',
      channelId: START_CHANNEL,
      exact: true,
      category: 'start',
      data: { url: '/?start=1', kind: 'break' },
    }))
    .filter((n) => n.fireAt > now && !isQuiet(n.fireAt, tz));
}

function isQuiet(ts: number, tz: number): boolean {
  const m = localMinutesOfDay(ts, tz);
  return m >= QUIET_FROM || m < 4 * 60;
}

/** একটা দিনের সব ডাক, সময়ের ক্রমে */
function planDay(
  data: AppData,
  day: DayKey,
  index: number,
  remainMs: number,
  tz: number
): PlannedNotification[] {
  const { pushLevel, eveningReminderMin, morningReminderMin } = data.settings;
  const starts = data.settings.startTimes.length > 0 ? data.settings.startTimes : [morningReminderMin];
  const full = index < FULL_DAYS;
  const remain = formatDurationBn(remainMs);
  const { prayers, checkInMinutes } = data.settings;
  const hunger = hungerDays(data, day, tz);
  const cat = (i: number): Msg => catCall(hunger, checkInMinutes, i);
  const out: Array<PlannedNotification & { min: number; soft: boolean }> = [];
  const add = (kind: ReminderKind, at: number, [title, body]: Msg, soft: boolean) => {
    // নামাজের সময়ে কাজের ডাক নয়: হালকাটা বাদ, জরুরিটা নামাজের পরে
    const after = prayerUntil(prayers, at);
    if (after != null && soft) return;
    const min = after ?? at;
    if (min >= QUIET_FROM) return;
    out.push({
      id: `${kind}-${day}-${min}`,
      min,
      soft,
      fireAt: atMinute(day, min, tz),
      title,
      body,
      channelId: kind === 'start' || kind === 'last' ? START_CHANNEL : REMINDER_CHANNEL,
      exact: kind === 'start' || kind === 'last',
      category: 'start',
      data: { url: '/', kind },
    });
  };

  starts.forEach((t, i) => {
    const msg: Msg =
      index >= FULL_DAYS
        ? cat(index + i)
        : [`${formatTimeBn(t)}, এখন বসার সময়`, remainMs > 0 ? `আজ ${remain}। প্রথম ৫ মিনিট দিয়ে শুরু করো।` : 'প্রথম ৫ মিনিট দিয়ে শুরু করো।'];
    add('start', t, msg, false);
    if (!full) return;
    const next = starts[i + 1] ?? QUIET_FROM;
    // একই সময়ে দুইদিন একই বার্তা যেন না আসে
    FOLLOW_UPS[pushLevel].forEach((f, k) => {
      if (t + f < next) add('nudge', t + f, k % 2 === 0 ? cat(k / 2 + index) : FOLLOW_MSG[(k + index) % FOLLOW_MSG.length], true);
    });
  });

  if (full && pushLevel === 'strong') {
    let k = index;
    for (let m = starts[0] + PULSE_EVERY * 2; m < 22 * 60; m += PULSE_EVERY) {
      add('nudge', m, k % 2 === 0 ? cat(k / 2) : PULSE_MSG[k % PULSE_MSG.length], true);
      k++;
    }
  }
  if (full && pushLevel !== 'soft' && remainMs > 0) {
    // ২০ মিনিট হাতে রেখে শেষ সময়
    const last = Math.floor(QUIET_FROM - remainMs / MS.MIN - 20);
    if (last > starts[0]) {
      add('last', last, ['এখন বসলে আজকের লক্ষ্য ধরা যাবে', `বাকি ${remain}। রাত ১১টার আগেই শেষ হয়ে যাবে।`], false);
    }
  }
  const evening = Math.min(eveningReminderMin, QUIET_FROM - 1);
  add(
    'evening',
    evening,
    full && remainMs > 0
      ? [`আজ আর ${remain} বাকি`, hunger > 0 ? `মিনি আজ এখনো খায়নি। ${toBnDigits(checkInMinutes)} মিনিট দিলেই তার মাছ।` : 'পুরোটা না হলেও চলবে। একটা ব্লক দিয়ে দিনটা শেষ করো।']
      : cat(index + 1),
    false
  );

  // গায়ে গায়ে লাগা ডাক বাদ: জরুরিটা থাকে, হালকাটা যায়
  const firm = out.filter((n) => !n.soft);
  const kept = [...firm];
  for (const n of out.filter((x) => x.soft)) {
    const gap = n.id.startsWith('nudge') ? MIN_GAP : 0;
    if (kept.every((o) => Math.abs(o.min - n.min) >= (o.soft || o.data.kind !== 'start' ? gap : 5))) kept.push(n);
  }
  return kept.sort((a, b) => a.min - b.min).map(({ min: _min, soft: _soft, ...n }) => n);
}

/** সামনের দিনগুলোর ডাক */
export function plannedReminders(data: AppData, now: number, todayKey: DayKey, tz: number): PlannedNotification[] {
  const p = todayProgress(data, todayKey, tz);
  const s = runningSession(data);
  const active = s ? activeSegment(s) : null;
  const working = s != null && active != null && reconcileSession(s, now, data.settings).status === 'running';
  const paused = pausedSince(s);
  // কাজের মাঝে বা এইমাত্র কাজ শেষ হলে ডাক নয়
  const lastEnd = data.sessions.reduce((m, x) => Math.max(m, x.endedAt ?? 0), 0);
  const restUntil = Math.max(
    lastEnd > 0 ? lastEnd + 40 * MS.MIN : 0,
    paused != null ? paused + (data.settings.breakMinutes + 40) * MS.MIN : 0
  );

  const out: PlannedNotification[] = [];
  for (let i = 0; i < PLAN_DAYS; i++) {
    if (i === 0 && (p.allMet || working)) continue;
    const remain = i === 0 ? Math.max(0, p.timerTargetMs - p.timerDoneMs) : p.timerTargetMs;
    for (const n of planDay(data, addDaysToKey(todayKey, i), i, remain, tz)) {
      if (n.fireAt <= now) continue;
      if (n.data.kind === 'nudge' && n.fireAt < restUntil) continue;
      out.push(n);
    }
  }
  return out;
}

/** নামাজের ডাক: কাজ, লক্ষ্য বা রাতের নীরবতার ওপর নির্ভর করে না */
export function plannedPrayers(data: AppData, now: number, todayKey: DayKey, tz: number): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (let i = 0; i < PLAN_DAYS; i++) {
    const day = addDaysToKey(todayKey, i);
    for (const p of data.settings.prayers) {
      if (!p.on) continue;
      const fireAt = atMinute(day, p.min, tz);
      if (fireAt <= now) continue;
      const name = p.key === 'dhuhr' && dowOfKey(day) === 4 ? 'জুমার' : PRAYERS[p.key].of;
      out.push({
        id: `prayer-${p.key}-${day}`,
        fireAt,
        title: `${name} নামাজের সময়`,
        body: 'কাজ একটু থামুক, আগে নামাজ। মিনি তোমার জায়গাটা দেখে রাখবে।',
        channelId: PRAYER_CHANNEL,
        exact: true,
        data: { url: '/', kind: 'prayer' },
      });
    }
  }
  return out.sort((a, b) => a.fireAt - b.fireAt);
}

/** এই মুহূর্তে যা যা শিডিউল থাকা উচিত, তার পুরো তালিকা (একমাত্র উৎস) */
export function planAll(data: AppData, now: number, todayKey: DayKey, tz: number): PlannedNotification[] {
  return [
    ...plannedCheckinChain(data, now, tz),
    ...plannedBreakEnd(data, now, tz),
    ...plannedReminders(data, now, todayKey, tz),
    ...plannedPrayers(data, now, todayKey, tz),
  ];
}

export function plannedTest(now: number): PlannedNotification {
  return {
    id: 'test',
    fireAt: now + 10_000,
    title: 'নোটিফিকেশন কাজ করছে!',
    body: 'এখন থেকে ঠিক সময়ে ডাকব।',
    channelId: START_CHANNEL,
    exact: true,
    data: { url: '/settings', kind: 'test' },
  };
}
