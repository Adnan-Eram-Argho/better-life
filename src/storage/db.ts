/**
 * src/storage/db.ts — AsyncStorage-এ JSON ডেটাবেস, backup slot ও migration কাঠামো।
 *
 * নিরাপত্তা নিয়ম:
 * - প্রতিটি লেখার আগে আগের ভালো ডেটার কপি BACKUP_KEY-তে রাখা হয়।
 * - parse ব্যর্থ হলে backup slot থেকে পুনরুদ্ধার করা হয়।
 * - schemaVersion অনুযায়ী migration চেইন।
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppData } from '../logic/types';
import { DEFAULT_SETTINGS, SCHEMA_VERSION } from '../logic/types';

export const DATA_KEY = '@dhankhet/data';
export const BACKUP_KEY = '@dhankhet/data-backup';

const OLD_REWARDS_TEXTS = [
  '১০০ দানায় প্রিয় খাবার, ৩০০ দানায় একটা সিনেমা',
  '১০০ তারায় প্রিয় খাবার, ৩০০ তারায় একটা সিনেমা',
];

export function defaultData(now: number): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    goals: [],
    sessions: [],
    checkins: [],
    ledger: [],
    dayStats: {},
    streak: { current: 0, best: 0, computedThrough: null, freezesLeftThisWeek: 1, weekKey: null },
    field: [],
  };
}

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * Migration চেইন। নতুন schema এলে এখানে ধাপ যোগ হবে, যেমন:
 *   migrations[2] = (d) => ({ ...d, newField: 'x' })
 * তাই পুরনো ব্যাকআপ চিরকাল খোলা যাবে।
 */
const migrations: Record<number, Migration> = {
  // v1 → v2 ইত্যাদি ভবিষ্যতে
};

/** পুরনো/আংশিক ডেটাকে বর্তমান schema-তে আনে (টেস্টেও ব্যবহৃত) */
export function migrate(raw: Record<string, unknown>): AppData {
  let v = (raw.schemaVersion as number) ?? 1;
  let d = raw;
  while (v < SCHEMA_VERSION) {
    const step = migrations[v];
    if (!step) break;
    d = step(d);
    v += 1;
  }
  d.schemaVersion = SCHEMA_VERSION;
  // settings-এ অনুপস্থিত ফিল্ড default দিয়ে
  d.settings = { ...DEFAULT_SETTINGS, ...(d.settings as object) };
  // পুরনো থিমের ডিফল্ট লেখাটা নতুনে; নিজে লিখে থাকলে যেমন আছে তেমনই থাকে
  const st = d.settings as AppData['settings'];
  if (OLD_REWARDS_TEXTS.includes(st.rewardsText)) st.rewardsText = DEFAULT_SETTINGS.rewardsText;
  if (!Array.isArray(d.sessions)) d.sessions = [];
  if (!Array.isArray(d.goals)) d.goals = [];
  if (!Array.isArray(d.checkins)) d.checkins = [];
  if (!Array.isArray(d.ledger)) d.ledger = [];
  if (!d.dayStats || typeof d.dayStats !== 'object') d.dayStats = {};
  if (!Array.isArray(d.field)) d.field = [];
  if (!d.streak || typeof d.streak !== 'object') {
    d.streak = { current: 0, best: 0, computedThrough: null, freezesLeftThisWeek: 1, weekKey: null };
  }
  for (const s of d.sessions as AppData['sessions']) {
    if (!Array.isArray(s.checkinLog)) s.checkinLog = [];
    if (!Array.isArray(s.segments)) s.segments = [];
  }
  return d as unknown as AppData;
}

export interface LoadResult {
  data: AppData;
  restoredFromBackup: boolean;
}

/** ডেটা লোড; parse ব্যর্থ হলে backup slot থেকে ফেরত */
export async function loadDb(): Promise<LoadResult> {
  const raw = await safeGet(DATA_KEY);
  if (raw != null) {
    try {
      const parsed = JSON.parse(raw);
      return { data: migrate(parsed), restoredFromBackup: false };
    } catch {
      // মূল key নষ্ট — backup থেকে চেষ্টা
    }
  }
  const backup = await safeGet(BACKUP_KEY);
  if (backup != null) {
    try {
      const parsed = JSON.parse(backup);
      return { data: migrate(parsed), restoredFromBackup: true };
    } catch {
      // দুটোই নষ্ট — নতুন শুরু
    }
  }
  return { data: defaultData(Date.now()), restoredFromBackup: false };
}

/** লেখার আগে আগের ভালো ডেটা backup slot-এ, তারপর মূল key-তে */
export async function saveDb(data: AppData): Promise<void> {
  const current = await safeGet(DATA_KEY);
  const json = JSON.stringify(data);
  try {
    if (current != null && current !== json) {
      await AsyncStorage.setItem(BACKUP_KEY, current);
    }
    await AsyncStorage.setItem(DATA_KEY, json);
  } catch (e) {
    // স্টোরেজ ভরে গেলে পরিষ্কার বার্তা
    const msg = e instanceof Error ? e.message : String(e);
    throw new StorageFullError(msg);
  }
}

export class StorageFullError extends Error {
  constructor(detail: string) {
    super(`স্টোরেজে জায়গা নেই, সেভ হয়নি (${detail})`);
    this.name = 'StorageFullError';
  }
}

async function safeGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}
