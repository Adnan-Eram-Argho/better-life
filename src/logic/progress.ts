/**
 * src/logic/progress.ts — আজকের প্রগ্রেস, উজ্জ্বলতার ধাপ interpolation,
 * সপ্তাহের হিসাব, গোল validation।
 */

import type { AppData, DayKey, SkyEmblem, Goal, GoalType, EmblemType, Session, Settings } from './types';
import { dayKeyOf, MS, weekKeyOf } from './time';
import { activeSegment, blocksFromCredited, reconcileSession } from './session';
import { creditedMsByDay } from './grains';
import { checkinInWindow, dayGoalStatuses, dayMet } from './streak';

export const MAX_ACTIVE_GOALS = 6;

/** আজকের সক্রিয় গোল (Home-এ শুধু এগুলো) */
export function activeGoalsToday(data: AppData, todayKey: DayKey, tz: number): Goal[] {
  return data.goals.filter((g) => {
    if (g.archivedAt != null) {
      const endDay = dayKeyOf(g.archivedAt, data.settings.dayStartHour, tz);
      if (todayKey > endDay) return false;
    }
    const startDay = dayKeyOf(g.activeFrom, data.settings.dayStartHour, tz);
    if (todayKey < startDay) return false;
    return true;
  });
}

export function countActiveGoals(data: AppData, todayKey: DayKey, tz: number): number {
  return activeGoalsToday(data, todayKey, tz).length;
}

/** নতুন গোল যোগ করা যাবে কি না */
export function canAddGoal(data: AppData, todayKey: DayKey, tz: number): boolean {
  return countActiveGoals(data, todayKey, tz) < MAX_ACTIVE_GOALS;
}

/** আজকের প্রতিটি গোলের অবস্থা + মোট টাইমার প্রগ্রেস */
export interface TodayProgress {
  goals: ReturnType<typeof dayGoalStatuses>;
  timerDoneMs: number;
  timerTargetMs: number;
  /** সব গোল মিলিয়ে আজ পূরণ হয়েছে কি না */
  allMet: boolean;
  dayGrains: number;
}

export function todayProgress(data: AppData, todayKey: DayKey, tz: number): TodayProgress {
  const goals = dayGoalStatuses(data, todayKey, tz);
  const timers = goals.filter((g) => g.goal.type === 'TIMER');
  const timerDoneMs = creditedMsByDay(data.sessions, data.settings, tz).get(todayKey) ?? 0;
  const daily = data.settings.dailyTargetMin;
  const timerTargetMs = daily != null ? daily * MS.MIN : timers.reduce((s, g) => s + g.goal.target * MS.MIN, 0);
  const day = dayMet(data, todayKey, tz);
  return {
    goals,
    timerDoneMs,
    timerTargetMs,
    allMet: day.anyGoal && day.met,
    dayGrains: data.ledger.filter((e) => e.dayKey === todayKey).reduce((s, e) => s + e.amount, 0),
  };
}

/** চলমান সেশন (একসাথে একটাই) */
export function runningSession(data: AppData): Session | null {
  return data.sessions.find((s) => s.endedAt == null) ?? null;
}

/** বিরতিতে কি না (চলমান সেশনের শেষ সেগমেন্ট বন্ধ) */
export function isPaused(data: AppData): boolean {
  const s = runningSession(data);
  if (!s) return false;
  return activeSegment(s) == null;
}

/** ব্যবহারকারীর দেখার মতো লাইভ অবস্থা */
export interface LiveState {
  running: boolean;
  paused: boolean;
  goalId: string | null;
  /** ঘড়িতে দেখানোর মোট সময় (elapsed) */
  elapsedMs: number;
  /** যাচাইকৃত (চেক-ইন হওয়া) সময় */
  creditedMs: number;
  status: 'running' | 'paused' | 'expired' | 'capped' | 'suspicious' | 'idle';
}

export function liveState(data: AppData, now: number, tz: number): LiveState {
  const s = runningSession(data);
  if (!s) {
    return { running: false, paused: false, goalId: null, elapsedMs: 0, creditedMs: 0, status: 'idle' };
  }
  const rec = reconcileSession(s, now, data.settings);
  let elapsed = 0;
  for (const seg of s.segments) {
    elapsed += Math.max(0, (seg.end ?? now) - seg.start);
  }
  const paused = activeSegment(s) == null;
  return {
    running: true,
    paused,
    goalId: s.goalId,
    elapsedMs: elapsed,
    creditedMs: rec.creditedMs,
    status: paused ? 'paused' : rec.status === 'running' ? 'running' : rec.status,
  };
}

/* ---------- উজ্জ্বলতার ধাপ ও interpolation ---------- */

export const STAGE_NAMES = ['ক্ষীণ', 'মিটমিটে', 'ঝিকমিকে', 'উজ্জ্বল', 'ঝলমলে', 'পুরো আলোকিত'];
export const MAX_STAGE = 5;

/**
 * আজকের একটা TIMER গোলের চিহ্ন কতটা উজ্জ্বল।
 * প্রতি যাচাইকৃত checkInMinutes ব্লকে এক ধাপ; ব্লকের ভেতরে অগ্রগতি
 * মসৃণভাবে interpolate হয়। সেশন মাঝপথে ছেড়ে দিলেও চিহ্ন নেভে না —
 * যতটা উজ্জ্বল ছিল ততটাই আকাশে থাকে।
 */
export function stageFor(todayCreditedMs: number, settings: Settings): { stage: number; progress: number } {
  const blockMs = settings.checkInMinutes * MS.MIN;
  const totalUnits = todayCreditedMs / blockMs;
  const stage = Math.min(MAX_STAGE, Math.floor(totalUnits));
  const progress = Math.min(1, totalUnits - stage);
  return { stage, progress };
}

/** সেশন শেষে আকাশে নতুন চিহ্ন, বা থাকাটাই আরও উজ্জ্বল */
export function emblemsAfterSession(
  field: SkyEmblem[],
  goalId: string,
  plantType: EmblemType,
  stage: number,
  progress: number,
  plantedAt: number,
  maxPlants: number
): SkyEmblem[] {
  // একই গোলের চিহ্ন থাকলে সেটাই আপডেট
  const existing = field.find(
    (p) => p.goalId === goalId && plantedAt - p.plantedAt < 7 * MS.DAY && stage > p.stage
  );
  if (existing) {
    return field.map((p) => (p.id === existing.id ? { ...p, stage, progress, plantedAt } : p));
  }
  const plant: SkyEmblem = {
    id: `plant-${plantedAt}-${Math.floor(Math.random() * 10000)}`,
    plantType,
    stage,
    progress,
    goalId,
    plantedAt,
    x: nextEmblemX(field),
  };
  const next = [...field, plant];
  return next.length > maxPlants ? next.slice(next.length - maxPlants) : next;
}

/** নতুন চিহ্নের x অবস্থান — বিক্ষিপ্তভাবে, তবে জমাট না হয়ে */
export function nextEmblemX(field: SkyEmblem[]): number {
  if (field.length === 0) return 0.5;
  const recent = field.slice(-8).map((p) => p.x);
  let best = 0.5;
  let bestGap = -1;
  for (let i = 0.1; i <= 0.9; i += 0.1) {
    let minDist = 1;
    for (const x of recent) minDist = Math.min(minDist, Math.abs(x - i));
    if (minDist > bestGap) {
      bestGap = minDist;
      best = i;
    }
  }
  return best;
}

/** দিনের লক্ষ্য পূরণের উদযাপন বাকি কি না */
export function harvestReadiness(data: AppData, todayKey: DayKey, tz: number): { readyToHarvest: boolean; goalIds: string[] } {
  const st = dayGoalStatuses(data, todayKey, tz);
  const metIds = st.filter((s) => s.met).map((s) => s.goal.id);
  const alreadyHarvested = data.ledger.some((e) => e.key.startsWith(`daily:${todayKey}:`));
  return { readyToHarvest: metIds.length > 0 && !alreadyHarvested, goalIds: metIds };
}

/** সপ্তাহের হিসাব: ঐ সপ্তাহে বন্ধ হওয়া দিনের মোট ক্রেডিট ও পূরণ */
export function weekHarvest(data: AppData, weekKey: string): { days: number; totalMs: number; grains: number } {
  const days = Object.values(data.dayStats).filter(
    (d) => d.closed && weekKeyOf(d.dayKey) === weekKey && d.met
  );
  const totalMs = days.reduce((s, d) => s + d.totalCreditedMs, 0);
  const grains = data.ledger
    .filter((e) => weekKeyOf(e.dayKey) === weekKey)
    .reduce((s, e) => s + e.amount, 0);
  return { days: days.length, totalMs, grains };
}

/* ---------- গোল validation ---------- */

export interface GoalInput {
  title: string;
  type: GoalType;
  target: number;
  plantType: EmblemType;
  windowStartMin?: number | null;
  windowEndMin?: number | null;
}

export function validateGoalInput(input: GoalInput, data: AppData, todayKey: DayKey, tz: number): string | null {
  const title = input.title.trim();
  if (title.length === 0) return 'নাম লিখো';
  if (title.length > 60) return 'নাম খুব বড় হয়ে গেছে';
  if (input.type === 'TIMER') {
    if (!Number.isFinite(input.target) || input.target < 5 || input.target > 720) {
      return 'দিনের লক্ষ্য ৫ থেকে ৭২০ মিনিটের মধ্যে রাখো';
    }
  } else if (input.type === 'COUNT') {
    if (!Number.isFinite(input.target) || input.target < 1 || input.target > 99) {
      return 'সংখ্যা ১ থেকে ৯৯-এর মধ্যে রাখো';
    }
  } else if (input.type === 'DAILY_CHECK') {
    if (input.windowStartMin != null && input.windowEndMin != null && input.windowStartMin === input.windowEndMin) {
      return 'সময়-জানালার শুরু আর শেষ এক হতে পারবে না';
    }
  }
  if (!canAddGoal(data, todayKey, tz)) return 'সক্রিয় গোল সর্বোচ্চ ৬টা';
  return null;
}

export const EMBLEM_LABELS: Record<EmblemType, string> = {
  paddy: 'তারা',
  sunflower: 'সূর্য',
  shapla: 'চাঁদ',
  mango: 'গ্রহ',
  wheat: 'ধূমকেতু',
};

export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  TIMER: 'সময় (মিনিট)',
  DAILY_CHECK: 'দৈনিক টিক',
  COUNT: 'গণনা',
};

/** COUNT গোলে আজকের গোনা সংখ্যা */
export function countToday(data: AppData, goalId: string, dayKey: DayKey, tz: number): number {
  const g = data.goals.find((x) => x.id === goalId);
  if (!g) return 0;
  return data.checkins.filter((c) => c.goalId === goalId && c.dayKey === dayKey && checkinInWindow(c, g, tz)).length;
}

/** আজকের টাইমার মোট (চলমানসহ) */
export function timerDoneToday(data: AppData, todayKey: DayKey, tz: number): number {
  const credited = dayGoalStatuses(data, todayKey, tz)
    .filter((s) => s.goal.type === 'TIMER')
    .reduce((s, x) => s + x.done, 0);
  void blocksFromCredited;
  return credited;
}
