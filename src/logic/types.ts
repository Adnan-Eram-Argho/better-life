/**
 * src/logic/types.ts — ডেটা মডেল (schema v1)
 *
 * সব সময় UTC milliseconds স্টোর করা হয়। dayKey ডিভাইসের লোকাল সময় থেকে
 * dayStartHour বিয়োগ করে বের করা হয় (তাই রাত ২টার কাজ আগের দিনের হিসাবে যায়)।
 */

import { DEFAULT_PRAYERS, type PrayerTime } from './prayers';

export const SCHEMA_VERSION = 1;

/** লোকাল দিনের key, যেমন "2026-12-19" */
export type DayKey = string;

export type GoalType = 'TIMER' | 'DAILY_CHECK' | 'COUNT';
/**
 * কাজের চিহ্ন। নামগুলো পুরনো থিমের; সেভ করা ডেটা আর ব্যাকআপ যেন না ভাঙে তাই
 * মান বদলানো হয়নি: paddy=তারা, sunflower=সূর্য, shapla=চাঁদ, mango=গ্রহ, wheat=ধূমকেতু।
 */
export type EmblemType = 'paddy' | 'sunflower' | 'shapla' | 'mango' | 'wheat';

export interface Goal {
  id: string;
  title: string;
  type: GoalType;
  /** TIMER: মিনিট; COUNT: সংখ্যা; DAILY_CHECK: 1 */
  target: number;
  plantType: EmblemType;
  /** UTC ms — এই তারিখ থেকে গোল সক্রিয় */
  activeFrom: number;
  /** UTC ms — archive হলে সেট, ডিলিট হয় না */
  archivedAt: number | null;
  /** DAILY_CHECK: ঐচ্ছিক সময়-জানালা (মিনিট, লোকাল দিনের 0-1439) */
  windowStartMin?: number | null;
  windowEndMin?: number | null;
  /** COUNT: প্রতি দিনের সর্বোচ্চ কত পর্যন্ত গোনা যাবে */
  countPerDay?: number;
  color?: string | null;
}

export interface SessionSegment {
  start: number;
  end: number | null;
}

export interface Session {
  id: string;
  goalId: string;
  startedAt: number;
  /** চলমান অংশগুলোর তালিকা; শেষ সেগমেন্টের end null মানে চলছে */
  segments: SessionSegment[];
  lastCheckInAt: number | null;
  endedAt: number | null;
  note: string | null;
  /** যাচাইকৃত সময় (ms) — চেক-ইন দিয়ে নিশ্চিত হওয়া অংশ */
  creditedMs: number;
  /** হাতে সংশোধন করা সময় (ms) */
  manualAdjustMs: number;
  /** সফল চেক-ইনগুলোর timestamp (epoch ms, ক্রমানুসারে) */
  checkinLog: number[];
  flags: {
    manual?: boolean;
    capped?: boolean;
    crossedDay?: boolean;
    suspicious?: boolean;
  };
}

export interface CheckIn {
  goalId: string;
  dayKey: DayKey;
  timestamp: number;
  edited: boolean;
}

export interface LedgerEntry {
  /** unique key, যেমন "session:ID:block3" — ডাবল পুরস্কার আটকায় */
  key: string;
  dayKey: DayKey;
  kind:
    | 'block'        // প্রতি যাচাইকৃত checkInMinutes
    | 'dailyGoal'    // দৈনিক লক্ষ্য পূরণ
    | 'weeklyGoal'   // সপ্তাহের কাজের দিন পূরণ
    | 'note'         // সেশন নোট লেখার বোনাস
    | 'surprise'     // র‍্যান্ডম সারপ্রাইজ
    | 'checkGoal'    // DAILY_CHECK পূরণ
    | 'countGoal';   // COUNT পূরণ
  amount: number;
  at: number;
  /** surprise রোলের ডিটেইলস (রিফ্রেশে বদলাবে না) */
  meta?: Record<string, string | number>;
}

export interface DayStat {
  dayKey: DayKey;
  /** সেই দিনের গোলগুলোর snapshot — পরে গোল বদলালেও পুরনো হিসাব অক্ষত */
  goalSnapshots: Record<
    string,
    { title: string; type: GoalType; target: number; done: number; doneUnit: 'ms' | 'count'; met: boolean }
  >;
  /** সেই দিনের মোট যাচাইকৃত সময় (ms) */
  totalCreditedMs: number;
  /** সেই দিনের সময়ের লক্ষ্য (ms); পুরনো দিনে নাও থাকতে পারে */
  targetMs?: number;
  met: boolean;
  /** ঐ দিনে freeze টোকেন খরচ হয়েছিল কি না */
  freezeUsed: boolean;
  closed: boolean;
}

export interface Settings {
  dayStartHour: number;      // ডিফল্ট ৪
  checkInMinutes: number;    // ডিফল্ট ২৫
  graceMinutes: number;      // ডিফল্ট ৫
  workDaysPerWeek: number;   // ডিফল্ট ৫
  /** বাস্তব পুরস্কারের লেখা, যেমন "১০০ মাছ হলে সিনেমা" */
  rewardsText: string;
  morningReminderMin: number; // দিনের মিনিট (লোকাল), ডিফল্ট 8*60=480
  eveningReminderMin: number; // ডিফল্ট 21*60=1260
  lowAnimation: boolean;
  lastBackupAt: number | null;
  /** দিনে মোট কত মিনিট কাজ; null = এখনো ঠিক করা হয়নি */
  dailyTargetMin: number | null;
  /** প্রতিদিন কখন কখন কাজে বসবে (লোকাল দিনের মিনিট, ছোট থেকে বড়) */
  startTimes: number[];
  /** কতটা জোরে ডাকবে */
  pushLevel: PushLevel;
  breakMinutes: number;
  /** কাজ চলার সময় স্ক্রিন জ্বালিয়ে রাখা */
  keepScreenOn: boolean;
  /** Nothing Phone (3a)-এর পেছনের আলো */
  glyphLights: boolean;
  /** পাঁচ ওয়াক্ত নামাজ; যেটা চালু সেটার সময়ে ডাকবে */
  prayers: PrayerTime[];
}

export type PushLevel = 'soft' | 'medium' | 'strong';

export interface StreakState {
  current: number;
  best: number;
  /** কোন dayKey পর্যন্ত হিসাব হয়ে গেছে */
  computedThrough: DayKey | null;
  freezesLeftThisWeek: number;
  weekKey: string | null;
}

export interface AppData {
  schemaVersion: number;
  settings: Settings;
  goals: Goal[];
  sessions: Session[];
  checkins: CheckIn[];
  ledger: LedgerEntry[];
  dayStats: Record<DayKey, DayStat>;
  streak: StreakState;
  /** আকাশে থাকা চিহ্নগুলো — সেশন শেষে স্থায়ী */
  field: SkyEmblem[];
}

export interface SkyEmblem {
  id: string;
  plantType: EmblemType;
  /** 0-5 পর্যন্ত — উজ্জ্বলতার ধাপ */
  stage: number;
  /** 0-1, ধাপের ভেতরের অগ্রগতি (মসৃণ বৃদ্ধি) */
  progress: number;
  goalId: string | null;
  plantedAt: number;
  x: number; // 0-1 দৃশ্যের ভেতরে আনুভূমিক অবস্থান
}

export const DEFAULT_SETTINGS: Settings = {
  dayStartHour: 4,
  checkInMinutes: 25,
  graceMinutes: 5,
  workDaysPerWeek: 5,
  rewardsText: '১০০ মাছ হলে প্রিয় খাবার, ৩০০ মাছ হলে একটা সিনেমা',
  morningReminderMin: 8 * 60,
  eveningReminderMin: 21 * 60,
  lowAnimation: false,
  lastBackupAt: null,
  dailyTargetMin: null,
  startTimes: [],
  pushLevel: 'strong',
  breakMinutes: 5,
  keepScreenOn: false,
  glyphLights: true,
  prayers: DEFAULT_PRAYERS,
};
