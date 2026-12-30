/** মিনির খিদে, মেজাজ আর নামাজের ডাক। */
import { DEFAULT_SETTINGS, SCHEMA_VERSION, type AppData, type LedgerEntry, type Session, type Settings } from '../src/logic/types';
import { catCall, catMood, hungerDays, mealCount } from '../src/logic/cat';
import { DEFAULT_PRAYERS, type PrayerKey } from '../src/logic/prayers';
import { planAll, plannedPrayers, PLAN_DAYS, PRAYER_CHANNEL } from '../src/logic/reminders';
import { migrate } from '../src/storage/db';
import { MS } from '../src/logic/time';

const TZ = 360;
// ২০২৬-১২-২১ সোমবার, ২৫ শুক্রবার
const at = (h: number, m = 0, day = 24) => Date.UTC(2026, 11, day, h, m) - TZ * MS.MIN;
const key = (day: number) => `2026-12-${day}`;
const meal = (day: number, kind: LedgerEntry['kind'] = 'block'): LedgerEntry => ({ key: `${kind}${day}`, dayKey: key(day), kind, amount: 1, at: at(10, 0, day) });
const prayers = (on: Partial<Record<PrayerKey, number>>) => DEFAULT_PRAYERS.map((p) => (on[p.key] != null ? { ...p, on: true, min: on[p.key]! } : p));

const make = (settings: Partial<Settings> = {}, rest: Partial<AppData> = {}): AppData => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { ...DEFAULT_SETTINGS, dailyTargetMin: 240, startTimes: [9 * 60, 15 * 60, 20 * 60], ...settings },
  goals: [{ id: 'a', title: 'a', type: 'TIMER', target: 60, plantType: 'paddy', activeFrom: at(5, 0, 21), archivedAt: null }],
  sessions: [],
  checkins: [],
  ledger: [],
  dayStats: {},
  streak: { current: 0, best: 0, computedThrough: null, freezesLeftThisWeek: 1, weekKey: null },
  field: [],
  ...rest,
});

describe('মিনির মেজাজ', () => {
  const mood = (d: AppData, day: number, h = 12) => catMood(d, at(h, 0, day), key(day), TZ, false);

  test('না খেলে এক এক দিনে খুশি → ক্ষুধার্ত → মন খারাপ → দুর্বল, তারপর আর খারাপ হয় না', () => {
    const d = make({ workDaysPerWeek: 7 }, { ledger: [meal(21)] });
    expect([21, 22, 23, 24, 25, 28].map((x) => mood(d, x))).toEqual(['happy', 'hungry', 'sad', 'weak', 'weak', 'weak']);
  });

  test('যেকোনো অবস্থা থেকে একটা মাছেই খুশি', () => {
    expect(mood(make({}, { ledger: [meal(1), meal(24)] }), 24)).toBe('happy');
  });

  test('ছুটির দিনে খিদে বাড়ে না, মিনি ঘুমায়', () => {
    const d = make({ workDaysPerWeek: 5 }, { ledger: [meal(25)] }); // শুক্রবার খেয়েছে
    expect(mood(d, 26)).toBe('sleep');
    expect(mood(d, 27)).toBe('sleep');
    expect(hungerDays(d, key(28), TZ)).toBe(1); // সোমবার
    expect(mood(make({ workDaysPerWeek: 5 }, { ledger: [meal(26)] }), 26)).toBe('happy');
  });

  test('রাতে ঘুমায়, তবে কাজ চললে পাশে জেগে থাকে', () => {
    const d = make();
    expect(mood(d, 24, 23)).toBe('sleep');
    expect(catMood(d, at(23), key(24), TZ, true)).toBe('work');
  });

  test('শুধু কাজের ব্লকই খাবার; বোনাস বা নোট নয়', () => {
    const d = make({}, { ledger: [meal(24, 'note'), meal(24, 'surprise')] });
    expect(mealCount(d)).toBe(0);
    expect(mood(d, 24)).not.toBe('happy');
  });

  test('নতুন ব্যবহারকারীর মিনি প্রথম দিনে শুধু ক্ষুধার্ত', () => {
    expect(mood(make(), 21)).toBe('hungry');
    expect(mood(make({}, { goals: [] }), 24)).toBe('hungry');
  });

  test('ডাকে মিনির অবস্থা বোঝা যায়', () => {
    const titles = (d: AppData) => planAll(d, at(5), key(24), TZ).filter((n) => n.fireAt < at(23)).map((n) => n.title);
    const w = make({ workDaysPerWeek: 7 }, { ledger: [meal(21)] });
    expect(titles(w)).toContain(catCall(3, 25)[0]);
    expect(titles({ ...w, ledger: [meal(23)] })).toContain(catCall(1, 25)[0]);
  });
});

describe('নামাজের সময়', () => {
  test('শুরুতে বন্ধ, পুরনো ডেটাতেও', () => {
    expect(plannedPrayers(make(), at(5), key(24), TZ)).toEqual([]);
    const { prayers: _drop, ...old } = DEFAULT_SETTINGS;
    expect(migrate({ schemaVersion: 1, settings: old }).settings.prayers).toEqual(DEFAULT_PRAYERS);
  });

  test('চালু করলে প্রতিদিন ঠিক মিনিটে, নিজের চ্যানেলে', () => {
    const list = plannedPrayers(make({ prayers: prayers({ dhuhr: 795, isha: 1410 }) }), at(5), key(24), TZ);
    expect(list).toHaveLength(PLAN_DAYS * 2);
    expect(list.slice(0, 2).map((n) => n.fireAt)).toEqual([at(13, 15), at(23, 30)]);
    expect(list.every((n) => n.exact && n.channelId === PRAYER_CHANNEL)).toBe(true);
    expect(new Set(list.map((n) => n.id)).size).toBe(list.length);
  });

  test('শুক্রবার জোহরের জায়গায় জুমা', () => {
    const list = plannedPrayers(make({ prayers: prayers({ dhuhr: 795 }) }), at(5), key(24), TZ);
    expect(list.slice(0, 2).map((n) => n.title)).toEqual(['জোহরের নামাজের সময়', 'জুমার নামাজের সময়']);
  });

  test('কাজ চলার মাঝেও ডাকে', () => {
    const s: Session = { id: 's', goalId: 'a', startedAt: at(13), segments: [{ start: at(13), end: null }], lastCheckInAt: null, endedAt: null, note: null, creditedMs: 0, manualAdjustMs: 0, checkinLog: [], flags: {} };
    const plan = planAll(make({ prayers: prayers({ dhuhr: 795 }) }, { sessions: [s] }), at(13, 1), key(24), TZ);
    expect(plan.some((n) => n.data.kind === 'prayer' && n.fireAt === at(13, 15))).toBe(true);
  });

  test('নামাজের সময়ে কাজের ডাক পড়ে না; বসার ডাক পরে সরে', () => {
    const plan = planAll(make({ prayers: prayers({ asr: 15 * 60 }) }), at(5), key(24), TZ).filter((n) => n.data.kind !== 'prayer');
    expect(plan.filter((n) => n.fireAt >= at(14, 55) && n.fireAt < at(15, 20))).toEqual([]);
    expect(plan.some((n) => n.data.kind === 'start' && n.fireAt === at(15, 20))).toBe(true);
  });

  test('সব চালু থাকলেও Android-এর ৫০০ অ্যালার্মের নিচে', () => {
    const all = DEFAULT_PRAYERS.map((p) => ({ ...p, on: true }));
    const plan = planAll(make({ prayers: all }), at(5), key(24), TZ);
    expect(plan.length).toBeLessThan(450);
    expect(new Set(plan.map((n) => n.id)).size).toBe(plan.length);
  });
});
