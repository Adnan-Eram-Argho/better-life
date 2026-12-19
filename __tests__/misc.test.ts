/**
 * __tests__/misc.test.ts — progress, plant stage, import validation, sky।
 */

import { plantStageFor, nextPlantX, fieldPlantAfterSession, validateGoalInput } from '../src/logic/progress';
import { validateImport, buildExportPayload } from '../src/logic/importExport';
import { skyForMinutes } from '../src/logic/sky';
import { defaultData, migrate } from '../src/storage/db';
import type { AppData, FieldPlant } from '../src/logic/types';
import { DEFAULT_SETTINGS } from '../src/logic/types';
import { MS } from '../src/logic/time';

const TZ = 360;

describe('plantStageFor (ধানের ধাপ)', () => {
  const S = { ...DEFAULT_SETTINGS };
  test('০ মিনিট → বীজতলা', () => {
    expect(plantStageFor(0, S)).toEqual({ stage: 0, progress: 0 });
  });
  test('২৫ মিনিট → চারা শুরু', () => {
    expect(plantStageFor(25 * MS.MIN, S).stage).toBe(1);
  });
  test('ব্লকের ভেতরে অগ্রগতি interpolate হয়', () => {
    const r = plantStageFor(37.5 * MS.MIN, S);
    expect(r.stage).toBe(1);
    expect(r.progress).toBeCloseTo(0.5, 5);
  });
  test('১২৫ মিনিট (৫ ব্লক) → শীষ', () => {
    expect(plantStageFor(125 * MS.MIN, S).stage).toBe(5);
  });
  test('৬ ব্লকের বেশি হলেও সর্বোচ্চ সোনালি (৫)', () => {
    const r = plantStageFor(300 * MS.MIN, S);
    expect(r.stage).toBe(5);
    expect(r.progress).toBe(1);
  });
});

describe('fieldPlantAfterSession', () => {
  test('একই গোলের নতুন বড় ধাপে আগের গাছই আপডেট হয়', () => {
    const field = [
      { id: 'p1', plantType: 'paddy' as const, stage: 2, progress: 0.5, goalId: 'g1', plantedAt: 1000, x: 0.5 },
    ];
    const next = fieldPlantAfterSession(field, 'g1', 'paddy', 3, 0.2, 2000, 24);
    expect(next).toHaveLength(1);
    expect(next[0].stage).toBe(3);
  });
  test('আলাদা গোলে নতুন গাছ লাগে', () => {
    const field = [
      { id: 'p1', plantType: 'paddy' as const, stage: 2, progress: 0.5, goalId: 'g1', plantedAt: 1000, x: 0.5 },
    ];
    const next = fieldPlantAfterSession(field, 'g2', 'sunflower', 1, 0, Date.now(), 24);
    expect(next).toHaveLength(2);
  });
  test('সর্বোচ্চ সীমার বেশি হলে পুরনো গাছ বাদ যায়', () => {
    let field: FieldPlant[] = Array.from({ length: 30 }, (_, i) => ({
      id: `p${i}`,
      plantType: 'paddy' as const,
      stage: 1,
      progress: 0,
      goalId: `g${i}`,
      plantedAt: i,
      x: i / 30,
    }));
    for (let i = 0; i < 10; i++) {
      field = fieldPlantAfterSession(field, `gn${i}`, 'paddy', 1, 0, Date.now() + i, 24);
    }
    expect(field.length).toBeLessThanOrEqual(24);
  });
  test('nextPlantX জমাট বাঁধে না', () => {
    const xs = [0.5, 0.5, 0.5].map((_, i) => i);
    void xs;
    const x1 = nextPlantX([{ id: 'a', plantType: 'paddy', stage: 1, progress: 0, goalId: 'g', plantedAt: 0, x: 0.5 }]);
    expect(x1).not.toBe(0.5);
  });
});

describe('validateGoalInput', () => {
  const data = defaultData(0);
  const todayKey = '2026-12-19';
  const base = { title: 'পড়া', type: 'TIMER' as const, target: 60, plantType: 'paddy' as const };

  test('ঠিক ইনপুট পাস', () => {
    expect(validateGoalInput(base, data, todayKey, TZ)).toBeNull();
  });
  test('খালি নাম বাতিল', () => {
    expect(validateGoalInput({ ...base, title: '  ' }, data, todayKey, TZ)).toContain('নাম');
  });
  test('TIMER ৫-এর কম বাতিল', () => {
    expect(validateGoalInput({ ...base, target: 3 }, data, todayKey, TZ)).toContain('মিনিট');
  });
  test('COUNT ৯৯-এর বেশি বাতিল', () => {
    expect(
      validateGoalInput({ ...base, type: 'COUNT' as const, target: 100 }, data, todayKey, TZ)
    ).toContain('সংখ্যা');
  });
});

describe('import validation', () => {
  test('সঠিক এক্সপোর্ট ভ্যালিড', () => {
    const data = defaultData(0);
    const env = buildExportPayload(data, Date.now());
    const v = validateImport(JSON.parse(JSON.stringify(env)));
    expect(v.ok).toBe(true);
    expect(v.data).toBeDefined();
  });

  test('ভুল ফাইল (magic নেই) বাতিল — কিছু মুছে না', () => {
    const v = validateImport({ something: 'else' });
    expect(v.ok).toBe(false);
    expect(v.errors.length).toBeGreaterThan(0);
  });

  test('নতুন schemaVersion বাতিল', () => {
    const data = defaultData(0);
    const env = buildExportPayload(data, Date.now());
    const v = validateImport({ ...env, schemaVersion: 99 });
    expect(v.ok).toBe(false);
    expect(v.errors.join()).toContain('ভার্সন');
  });

  test('সেশনের ভাঙা কাঠামো বাতিল', () => {
    const data = defaultData(0);
    const env = buildExportPayload(data, Date.now());
    const broken = { ...env, data: { ...env.data, sessions: [{ id: 'x' }] } };
    const v = validateImport(broken);
    expect(v.ok).toBe(false);
  });

  test('ledger-এ ডুপ্লিকেট key বাতিল', () => {
    const data = defaultData(0);
    const env = buildExportPayload(data, Date.now());
    const dup = [
      ...env.data.ledger,
      { key: 'k', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 1 },
      { key: 'k', dayKey: '2026-12-19', kind: 'block', amount: 1, at: 2 },
    ];
    const v = validateImport({ ...env, data: { ...env.data, ledger: dup } });
    expect(v.ok).toBe(false);
    expect(v.errors.join()).toContain('দুইবার');
  });
});

describe('sky', () => {
  test('ভোর-দুপুর-সন্ধ্যা-রাত পর্যায়ক্রম', () => {
    expect(skyForMinutes(5 * 60).name).not.toBe('night');
    expect(skyForMinutes(12 * 60).name).toBe('noon');
    expect(skyForMinutes(19 * 60).name).toBe('dusk');
    expect(skyForMinutes(2 * 60).name).toBe('night');
  });
  test('রাতে isNight, দুপুরে নয়', () => {
    expect(skyForMinutes(23 * 60).isNight).toBe(true);
    expect(skyForMinutes(12 * 60).isNight).toBe(false);
  });
});

describe('storage migrate', () => {
  test('অনুপস্থিত ফিল্ড default দিয়ে পূরণ', () => {
    const raw = { schemaVersion: 1 } as Record<string, unknown>;
    const d = migrate(raw);
    expect(d.settings.checkInMinutes).toBe(25);
    expect(Array.isArray(d.sessions)).toBe(true);
    expect(d.streak.freezesLeftThisWeek).toBe(1);
  });

  test('চলমান সেশনে checkinLog না থাকলে খালি অ্যারে', () => {
    const raw = {
      schemaVersion: 1,
      settings: {},
      sessions: [{ id: 's', goalId: 'g', startedAt: 1, segments: [{ start: 1, end: null }] }],
    } as unknown as Record<string, unknown>;
    const d = migrate(raw);
    const s = d.sessions[0];
    expect(s.checkinLog).toEqual([]);
  });
});
