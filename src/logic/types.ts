/**
 * src/logic/types.ts — ডেটা মডেল (schema v1)
 *
 * সব সময় UTC milliseconds স্টোর করা হয়। dayKey ডিভাইসের লোকাল সময় থেকে
 * dayStartHour বিয়োগ করে বের করা হয় (তাই রাত ২টার কাজ আগের দিনের হিসাবে যায়)।
 */

export const SCHEMA_VERSION = 1;

/** লোকাল দিনের key, যেমন "2026-12-19" */
export type DayKey = string;

export type GoalType = 'TIMER' | 'DAILY_CHECK' | 'COUNT';
export type PlantType = 'paddy' | 'sunflower' | 'shapla' | 'mango' | 'wheat';

export interface Goal {
  id: string;
  title: string;
  type: GoalType;
  /** TIMER: মিনিট; COUNT: সংখ্যা; DAILY_CHECK: 1 */
  target: number;
  plantType: PlantType;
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
  /** বাস্তব পুরস্কারের লেখা, যেমন "১০০ দানায় সিনেমা" */
  rewardsText: string;
  morningReminderMin: number; // দিনের মিনিট (লোকাল), ডিফল্ট 8*60=480
  eveningReminderMin: number; // ডিফল্ট 21*60=1260
  lowAnimation: boolean;
  lastBackupAt: number | null;
}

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
  /** ক্ষেতে লেগে থাকা গাছ — সেশন শেষে স্থায়ী */
  field: FieldPlant[];
}

export interface FieldPlant {
  id: string;
  plantType: PlantType;
  /** 0-5 পর্যন্ত — বীজতলা→চারা→কুশি→থোড়→শীষ→সোনালি */
  stage: number;
  /** 0-1, ধাপের ভেতরের অগ্রগতি (মসৃণ বৃদ্ধি) */
  progress: number;
  goalId: string | null;
  plantedAt: number;
  x: number; // 0-1 ক্ষেতের ভেতরে আনুভূমিক অবস্থান
}

export const DEFAULT_SETTINGS: Settings = {
  dayStartHour: 4,
  checkInMinutes: 25,
  graceMinutes: 5,
  workDaysPerWeek: 5,
  rewardsText: '১০০ দানায় প্রিয় খাবার, ৩০০ দানায় একটা সিনেমা',
  morningReminderMin: 8 * 60,
  eveningReminderMin: 21 * 60,
  lowAnimation: false,
  lastBackupAt: null,
};
