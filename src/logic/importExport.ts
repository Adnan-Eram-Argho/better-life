/**
 * src/logic/importExport.ts — ব্যাকআপ JSON-এর schema validation (pure)।
 * Import করার আগে ফাইলটা এই ফাংশন দিয়ে যাচাই হয়; ভুল ফাইলে কিছু মুছবে না।
 */

import type { AppData } from './types';
import { SCHEMA_VERSION, DEFAULT_SETTINGS } from './types';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  data?: AppData;
}

export const EXPORT_MAGIC = 'dhankhet-backup';

export interface ExportEnvelope {
  magic: string;
  schemaVersion: number;
  exportedAt: number;
  data: AppData;
}

export function buildExportPayload(data: AppData, exportedAt: number): ExportEnvelope {
  return {
    magic: EXPORT_MAGIC,
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    data,
  };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** সংখ্যা কি না (unknown-এর জন্য সংকীর্ণকারী) */
function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Import-এর আগে কাঠামো যাচাই — যতটা সম্ভব কঠোর, তবে ভবিষ্যত-সহিষ্ণু */
export function validateImport(json: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(json)) return { ok: false, errors: ['ফাইলটা সঠিক ব্যাকআপ নয়'] };
  if (json.magic !== EXPORT_MAGIC) errors.push('এটা Better Life-এর ব্যাকআপ ফাইল নয়');
  const sv = json.schemaVersion;
  if (!isNum(sv) || sv < 1) {
    errors.push('schemaVersion পাওয়া যায়নি');
  }
  if (isNum(sv) && sv > SCHEMA_VERSION) {
    errors.push(`এই ব্যাকআপ নতুন ভার্সনের (v${String(sv)}); আগে অ্যাপ আপডেট করো`);
  }
  const d = json.data;
  if (!isObj(d)) {
    errors.push('ডেটা অংশটা নেই');
    return { ok: false, errors };
  }
  if (!Array.isArray(d.goals)) errors.push('goals তালিকা পাওয়া যায়নি');
  if (!Array.isArray(d.sessions)) errors.push('sessions তালিকা পাওয়া যায়নি');
  if (!Array.isArray(d.checkins)) errors.push('checkins তালিকা পাওয়া যায়নি');
  if (!Array.isArray(d.ledger)) errors.push('ledger তালিকা পাওয়া যায়নি');
  if (!isObj(d.dayStats)) errors.push('dayStats পাওয়া যায়নি');
  if (!isObj(d.settings)) errors.push('settings পাওয়া যায়নি');
  if (errors.length > 0) return { ok: false, errors };

  // গভীরতর যাচাই: প্রতিটি গোল/সেশনের কাঠামো
  const goals = d.goals as unknown[];
  for (const [i, g] of goals.entries()) {
    if (!isObj(g) || typeof g.id !== 'string' || typeof g.title !== 'string') {
      errors.push(`গোল #${String(i + 1)} ভুল আকারে`);
      break;
    }
  }
  const sessions = d.sessions as unknown[];
  for (const [i, s] of sessions.entries()) {
    if (
      !isObj(s) ||
      typeof s.id !== 'string' ||
      typeof s.goalId !== 'string' ||
      !Array.isArray(s.segments) ||
      s.segments.some((seg) => !isObj(seg) || typeof seg.start !== 'number')
    ) {
      errors.push(`সেশন #${String(i + 1)} ভুল আকারে`);
      break;
    }
  }
  const ledger = d.ledger as unknown[];
  const keySet = new Set<string>();
  for (const [i, e] of ledger.entries()) {
    if (!isObj(e) || typeof e.key !== 'string' || typeof e.amount !== 'number') {
      errors.push(`মাছের হিসাব #${String(i + 1)} ভুল আকারে`);
      break;
    }
    if (keySet.has(e.key)) {
      errors.push(`মাছের হিসাবে একই key দুইবার (${e.key})`);
      break;
    }
    keySet.add(e.key as string);
  }

  if (errors.length > 0) return { ok: false, errors };

  // settings-এর অনুপস্থিত মান default দিয়ে পূরণ
  const settings = { ...DEFAULT_SETTINGS, ...(d.settings as object) };
  const data: AppData = {
    schemaVersion: SCHEMA_VERSION,
    settings,
    goals: d.goals as AppData['goals'],
    sessions: (d.sessions as AppData['sessions']).map((s) => ({
      ...s,
      checkinLog: Array.isArray(s.checkinLog) ? s.checkinLog : [],
    })),
    checkins: d.checkins as AppData['checkins'],
    ledger: d.ledger as AppData['ledger'],
    dayStats: d.dayStats as AppData['dayStats'],
    streak: {
      current: 0,
      best: 0,
      computedThrough: null,
      freezesLeftThisWeek: 1,
      weekKey: null,
      ...(isObj(d.streak) ? d.streak : {}),
    },
    field: Array.isArray(d.field) ? (d.field as AppData['field']) : [],
  };
  return { ok: true, errors: [], data };
}
