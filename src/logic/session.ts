/**
 * src/logic/session.ts — সেশন ক্রেডিট, চেক-ইন যাচাই, দিনে ভাগ, ব্লক গণনা।
 *
 * মূল নীতি: সময়ের হিসাব নোটিফিকেশন পৌঁছানোর ওপর নির্ভর করে না।
 * অ্যাপ খোলার মুহূর্তে timestamp দিয়ে হিসাব হয়: কোনো চেক-ইন নির্ধারিত
 * সময় + graceMinutes-এর মধ্যে নিশ্চিত না হলে সেশন শেষ ধরা হয় শেষ সফল
 * চেক-ইন পর্যন্ত।
 */

import type { DayKey, Session, SessionSegment, Settings } from './types';
import { dayKeyOf, MS } from './time';

/** একটা সেশনের creditedMs সর্বোচ্চ ৪ ঘন্টা */
export const SESSION_CAP_MS = 4 * MS.HOUR;
/** এত বেশি সময়ের চলমান সেশন = ঘড়ির গোলমাল, suspicious */
export const SUSPICIOUS_SESSION_MS = 24 * MS.HOUR;

export function sessionElapsedMs(s: Session, now: number): number {
  let total = 0;
  for (const seg of s.segments) {
    const end = seg.end ?? now;
    total += Math.max(0, end - seg.start);
  }
  return total;
}

export function activeSegment(s: Session): SessionSegment | null {
  if (s.endedAt != null) return null;
  const last = s.segments[s.segments.length - 1];
  return last && last.end == null ? last : null;
}

/** বন্ধ সেগমেন্টগুলোর মোট সময় (ইচ্ছাকৃত বিরতি/শেষ = উপস্থিতির প্রমাণ, পুরোটা ক্রেডিট) */
export function closedSegmentsMs(s: Session): number {
  let total = 0;
  for (const seg of s.segments) {
    if (seg.end != null) total += Math.max(0, seg.end - seg.start);
  }
  return total;
}

export type ReconcileStatus =
  | 'running' // ঠিক চলছে, পরের চেক-ইনের জানালা এখনো খোলা
  | 'expired' // চেক-ইন মিস, শেষ সফল চেক-ইন পর্যন্ত ক্রেডিট
  | 'capped' // ৪ ঘন্টার সীমা পূর্ণ
  | 'suspicious'; // ঘড়ি গোলমাল / ২৪ঘন্টার বেশি

export interface ReconcileResult {
  status: ReconcileStatus;
  stillRunning: boolean;
  /** চলমান সেগমেন্টে যাচাইকৃত শেষ মুহূর্ত (epoch ms), expired হলে সেশনের কার্যকর শেষ */
  verifiedEndAt: number | null;
  /** মোট যাচাইকৃত সময় (বন্ধ সেগমেন্ট + চলমান অংশের যাচাইকৃত অংশ) */
  creditedMs: number;
  flags: Session['flags'];
}

/**
 * চলমান সেশনের অবস্থা নির্ণয়। pure — কোনো side effect নেই।
 *
 * চেক-ইন শৃঙ্খল: সেগমেন্ট শুরু থেকে প্রতি checkInMinutes পর একটা due।
 * due নিশ্চিত ধরা হয় যদি checkinLog-এ এমন t থাকে যে due <= t <= due+grace।
 * কোনো due-এর জানালা (due+grace) পেরিয়ে গেছে কিন্তু নিশ্চিত হয়নি →
 * সেশন শেষ, ক্রেডিট শেষ সফল চেক-ইন পর্যন্ত।
 */
export function reconcileSession(s: Session, now: number, settings: Settings): ReconcileResult {
  const flags: Session['flags'] = { ...s.flags };
  const closed = closedSegmentsMs(s);

  // ঘড়ির গোলমাল ধরা
  if (now < s.startedAt - MS.MIN || now - s.startedAt > SUSPICIOUS_SESSION_MS) {
    return {
      status: 'suspicious',
      stillRunning: false,
      verifiedEndAt: null,
      creditedMs: Math.min(closed + s.manualAdjustMs, SESSION_CAP_MS),
      flags: { ...flags, suspicious: true },
    };
  }

  const seg = activeSegment(s);
  if (!seg) {
    // চলমান সেগমেন্ট নেই (থামানো কিন্তু endedAt নেই — যেমন বিরতিতে)
    return {
      status: 'running',
      stillRunning: true,
      verifiedEndAt: null,
      creditedMs: Math.min(closed + s.manualAdjustMs, SESSION_CAP_MS),
      flags,
    };
  }

  const checkInMs = settings.checkInMinutes * MS.MIN;
  const graceMs = settings.graceMinutes * MS.MIN;

  let verifiedEnd: number = seg.start; // কোনো চেক-ইন নিশ্চিত না হলে ক্রেডিট ০
  let expired = false;

  const maxK = Math.floor(SESSION_CAP_MS / checkInMs);
  for (let k = 1; k <= maxK; k++) {
    const due = seg.start + k * checkInMs;
    if (now <= due + graceMs) break; // এই due-এর জানালা এখনো খোলা
    const conf = (s.checkinLog ?? []).find((t) => t >= due && t <= due + graceMs);
    if (conf == null) {
      expired = true;
      break;
    }
    // ক্রেডিট due পর্যন্তই — চেক-ইন গ্রেসের শেষে হলেও due-ই গোনা যাবে,
    // নইলে দেরিতে ট্যাপ করলে বাড়তি সময় পেয়ে যেত
    verifiedEnd = Math.max(verifiedEnd, due);
  }

  const openVerified = Math.max(0, verifiedEnd - seg.start);

  if (expired) {
    const credited = Math.min(closed + openVerified + s.manualAdjustMs, SESSION_CAP_MS);
    return {
      status: 'expired',
      stillRunning: false,
      verifiedEndAt: verifiedEnd,
      creditedMs: credited,
      flags,
    };
  }

  // মেয়াদ শেষ না হয়ে ৪ ঘন্টা পূর্ণ?
  if (closed + (now - seg.start) + s.manualAdjustMs >= SESSION_CAP_MS) {
    const openPart = Math.max(0, SESSION_CAP_MS - closed - s.manualAdjustMs);
    return {
      status: 'capped',
      stillRunning: false,
      verifiedEndAt: seg.start + openPart,
      creditedMs: SESSION_CAP_MS,
      flags: { ...flags, capped: true },
    };
  }

  // এখনো চলছে; যাচাইকৃত = বন্ধ অংশ + শেষ নিশ্চিত চেক-ইন পর্যন্ত
  const credited = Math.min(closed + openVerified + s.manualAdjustMs, SESSION_CAP_MS);
  return {
    status: 'running',
    stillRunning: true,
    verifiedEndAt: null,
    creditedMs: credited,
    flags,
  };
}

/** সেশন শেষ করার সময় চূড়ান্ত creditedMs (ইচ্ছাকৃত শেষ = উপস্থিতি, চলমান অংশ পুরোটা) */
export function finalizeSessionCredit(s: Session, endedAt: number, settings: Settings): number {
  const closed = closedSegmentsMs(s);
  const seg = activeSegment(s);
  let openPart = 0;
  if (seg) openPart = Math.max(0, endedAt - seg.start);
  return Math.min(closed + openPart + s.manualAdjustMs, SESSION_CAP_MS);
}

/**
 * সেশন চূড়ান্তভাবে বন্ধ করা (pure)।
 * - ঠিকঠাক চলছিল → এই মুহূর্ত পর্যন্ত পুরোটা।
 * - চেক-ইন মিস / ৪ ঘণ্টা পার → শেষ যাচাইকৃত মুহূর্তে কেটে দেওয়া হয়।
 * claimedMinutes: ফিরে এসে বলা মোট কাজের মিনিট; যাচাইকৃতের বেশি অংশটা
 * manual হিসেবে যোগ হয়, তবে অতিবাহিত সময়ের বেশি নয়।
 */
export function closeSession(
  s: Session,
  now: number,
  settings: Settings,
  claimedMinutes?: number
): Session {
  let rec = reconcileSession(s, now, settings);
  const suspicious = rec.status === 'suspicious';
  if (suspicious && now >= s.startedAt) {
    // অনেকদিন পরে খোলা: চেক-ইন শৃঙ্খল দিয়ে আসল যাচাইকৃত অংশ বের করা
    rec = reconcileSession(s, s.startedAt + SUSPICIOUS_SESSION_MS, settings);
  }
  const elapsed = sessionElapsedMs(s, now);
  const segments = s.segments.map((seg) => {
    if (seg.end != null) return seg;
    const end = rec.status === 'running' ? now : rec.verifiedEndAt ?? seg.start;
    return { start: seg.start, end: Math.max(seg.start, end) };
  });
  const verified = Math.min(closedSegmentsMs({ ...s, segments }), SESSION_CAP_MS);
  let manual = s.manualAdjustMs;
  if (claimedMinutes != null) {
    const claimed = Math.min(claimedMinutes * MS.MIN, elapsed, SESSION_CAP_MS);
    manual = Math.max(0, claimed - verified);
  }
  return {
    ...s,
    segments,
    endedAt: Math.max(now, s.startedAt),
    manualAdjustMs: manual,
    creditedMs: Math.min(verified + manual, SESSION_CAP_MS),
    flags: {
      ...s.flags,
      ...(manual > 0 ? { manual: true } : {}),
      ...(rec.status === 'capped' ? { capped: true } : {}),
      ...(suspicious ? { suspicious: true } : {}),
    },
  };
}

/** এখন কোনো চেক-ইনের জানালা খোলা এবং অনিশ্চিত কি না */
export function openCheckIn(s: Session, now: number, settings: Settings): { dueAt: number; until: number } | null {
  const seg = activeSegment(s);
  if (!seg || reconcileSession(s, now, settings).status !== 'running') return null;
  const step = settings.checkInMinutes * MS.MIN;
  const grace = settings.graceMinutes * MS.MIN;
  const k = Math.floor((now - seg.start) / step);
  if (k < 1) return null;
  const dueAt = seg.start + k * step;
  if (now > dueAt + grace) return null;
  if ((s.checkinLog ?? []).some((t) => t >= dueAt && t <= dueAt + grace)) return null;
  return { dueAt, until: dueAt + grace };
}

/**
 * অ্যাপের বাইরে অগ্রগতি দেখানোর সীমা: কোথা থেকে গোনা, আর আর কোনো উত্তর
 * না এলে কখন থামতে হবে। কাজ না চললে null।
 */
export function liveWindow(s: Session, now: number, settings: Settings): { start: number; step: number; until: number } | null {
  const seg = activeSegment(s);
  if (!seg || reconcileSession(s, now, settings).status !== 'running') return null;
  const step = settings.checkInMinutes * MS.MIN;
  const grace = settings.graceMinutes * MS.MIN;
  const closed = closedSegmentsMs(s);
  let until = seg.start + SESSION_CAP_MS - closed - s.manualAdjustMs;
  for (let due = seg.start + step; due + grace < until; due += step) {
    if (!(s.checkinLog ?? []).some((t) => t >= due && t <= due + grace)) {
      until = due + grace;
      break;
    }
  }
  return { start: seg.start - closed, step, until };
}

/** যাচাইকৃত সময় থেকে ব্লক সংখ্যা (প্রতি checkInMinutes-এ এক ব্লক) */
export function blocksFromCredited(creditedMs: number, settings: Settings): number {
  return Math.floor(creditedMs / (settings.checkInMinutes * MS.MIN));
}

/** manual সময়ের মাছ অর্ধেক মূল্যে */
export function blocksFromManual(manualAdjustMs: number, settings: Settings): number {
  return Math.floor(manualAdjustMs / 2 / (settings.checkInMinutes * MS.MIN));
}

/** [start, end] ক্রেডিট-সময়কে dayKey অনুযায়ী ভাগ (dayStartHour পেরোলে দুই দিনে) */
export function splitMsByDay(
  start: number,
  end: number,
  dayStartHour: number,
  tzOffsetMinutes: number
): Array<{ dayKey: DayKey; ms: number }> {
  const out: Array<{ dayKey: DayKey; ms: number }> = [];
  if (end <= start) return out;
  let cursor = start;
  while (cursor < end) {
    const dk = dayKeyOf(cursor, dayStartHour, tzOffsetMinutes);
    // এই dayKey-এর শুরুর UTC ms: লোকাল মাঝরাত = UTC + tz, তারপর dayStartHour
    const [y, m, d] = dk.split('-').map(Number);
    const dayStartUtc = Date.UTC(y, m - 1, d) - tzOffsetMinutes * MS.MIN + dayStartHour * MS.HOUR;
    // পরের দিন-সীমা = আজকের সীমা + ২৪ ঘণ্টা
    const nextBoundary = dayStartUtc + MS.DAY;
    const segEnd = Math.min(end, nextBoundary);
    const ms = segEnd - cursor;
    if (ms > 0) {
      const prev = out.find((o) => o.dayKey === dk);
      if (prev) prev.ms += ms;
      else out.push({ dayKey: dk, ms });
    }
    cursor = segEnd;
  }
  return out;
}

/** পুরো সেশনের যাচাইকৃত সময় দিন অনুযায়ী ভাগ */
export function sessionCreditByDay(
  s: Session,
  settings: Settings,
  tzOffsetMinutes: number
): Array<{ dayKey: DayKey; ms: number }> {
  const acc = new Map<DayKey, number>();
  for (const seg of s.segments) {
    const end = seg.end ?? s.endedAt ?? seg.start;
    if (end <= seg.start) continue;
    for (const part of splitMsByDay(seg.start, end, settings.dayStartHour, tzOffsetMinutes)) {
      acc.set(part.dayKey, (acc.get(part.dayKey) ?? 0) + part.ms);
    }
  }
  if (s.manualAdjustMs > 0) {
    const anchor = s.endedAt ?? s.startedAt;
    const dk = dayKeyOf(anchor, settings.dayStartHour, tzOffsetMinutes);
    acc.set(dk, (acc.get(dk) ?? 0) + s.manualAdjustMs);
  }
  return [...acc.entries()].map(([dayKey, ms]) => ({ dayKey, ms }));
}

/** চেক-ইন শৃঙ্খলের due তালিকা (absolute সময়) — সর্বোচ্চ ৪ ঘন্টা */
export interface CheckInDue {
  id: string;
  dueAt: number;
  /** রাত ১১টার পরের due নীরব চ্যানেলে */
  silent: boolean;
}

export function planCheckInChain(
  sessionId: string,
  segmentStart: number,
  now: number,
  settings: Settings,
  tzOffsetMinutes: number
): CheckInDue[] {
  const checkInMs = settings.checkInMinutes * MS.MIN;
  const dues: CheckInDue[] = [];
  const maxK = Math.floor(SESSION_CAP_MS / checkInMs);
  for (let k = 1; k <= maxK; k++) {
    const dueAt = segmentStart + k * checkInMs;
    if (dueAt <= now) continue; // পেরিয়ে যাওয়া due আর শিডিউল হবে না
    // লোকাল ২৩:০০-এর পরে হলে নীরব
    const localMin = localMinutesOfDay(dueAt, tzOffsetMinutes);
    dues.push({ id: `checkin-${sessionId}-${k}`, dueAt, silent: localMin >= 23 * 60 || localMin < 4 * 60 });
  }
  return dues;
}

export function localMinutesOfDay(ts: number, tzOffsetMinutes: number): number {
  const local = new Date(ts + tzOffsetMinutes * MS.MIN);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** due নিশ্চিত হওয়া উচিত কি না এখন (চেক-ইন স্ক্রিনে দেখানোর জন্য) */
export function pendingDueInfo(
  s: Session,
  now: number,
  settings: Settings
): { dueAt: number; confirmUntil: number } | null {
  const seg = activeSegment(s);
  if (!seg) return null;
  const checkInMs = settings.checkInMinutes * MS.MIN;
  const graceMs = settings.graceMinutes * MS.MIN;
  const k = Math.floor((now - seg.start) / checkInMs) + 1;
  const dueAt = seg.start + Math.max(1, k) * checkInMs;
  // সবচেয়ে কাছের অতীত/বর্তমান due যার জানালা এখনো খোলা
  const kk = Math.max(1, Math.ceil((now - graceMs - seg.start) / checkInMs));
  const dueAt2 = seg.start + kk * checkInMs;
  void dueAt;
  return { dueAt: dueAt2, confirmUntil: dueAt2 + graceMs };
}
