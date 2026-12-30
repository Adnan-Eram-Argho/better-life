/** দৈনিক সময় ধরে রাখার অংশ: ডাকের প্ল্যান, দেরিতে ফেরা, বোনাস। */
import { DEFAULT_SETTINGS, SCHEMA_VERSION, type AppData, type Goal, type Session, type Settings } from '../src/logic/types';
import { pausedSince, planAll, PLAN_DAYS, QUIET_FROM } from '../src/logic/reminders';
import { closeSession, liveWindow, localMinutesOfDay, openCheckIn } from '../src/logic/session';
import { settleRewards } from '../src/logic/rewards';
import { dayGoalStatuses, dayMet } from '../src/logic/streak';
import { creditedMsByDay } from '../src/logic/grains';
import { MS } from '../src/logic/time';

const TZ = 360;
const DAY = '2026-12-24';
/** ঢাকার লোকাল সময় */
const at = (h: number, m = 0, day = 24) => Date.UTC(2026, 11, day, h, m) - TZ * MS.MIN;

const goal = (id: string): Goal => ({ id, title: id, type: 'TIMER', target: 60, plantType: 'paddy', activeFrom: at(5, 0, 1), archivedAt: null });

const make = (settings: Partial<Settings> = {}, rest: Partial<AppData> = {}): AppData => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { ...DEFAULT_SETTINGS, dailyTargetMin: 240, startTimes: [9 * 60, 15 * 60, 20 * 60], ...settings },
  goals: [goal('a'), goal('b')],
  sessions: [],
  checkins: [],
  ledger: [],
  dayStats: {},
  streak: { current: 0, best: 0, computedThrough: null, freezesLeftThisWeek: 1, weekKey: null },
  field: [],
  ...rest,
});

const session = (start: number, end: number | null, patch: Partial<Session> = {}): Session => ({
  id: `s${start}`,
  goalId: 'a',
  startedAt: start,
  segments: [{ start, end }],
  lastCheckInAt: null,
  endedAt: end,
  note: null,
  creditedMs: end ? end - start : 0,
  manualAdjustMs: 0,
  checkinLog: [],
  flags: {},
  ...patch,
});

describe('ডাকের প্ল্যান', () => {
  test('অ্যাপ না খুললেও সামনের ১৪ দিন ডাক থাকে', () => {
    const plan = planAll(make(), at(5), DAY, TZ);
    const days = new Set(plan.map((n) => new Date(n.fireAt + TZ * MS.MIN).toISOString().slice(0, 10)));
    expect(days.size).toBe(PLAN_DAYS);
    // Android একটা অ্যাপকে সর্বোচ্চ ৫০০ অ্যালার্ম দেয়
    expect(plan.length).toBeLessThan(400);
  });

  test('প্রতিটা শুরুর সময়ে ঠিক মিনিটে অ্যালার্ম', () => {
    const starts = planAll(make(), at(5), DAY, TZ).filter((n) => n.data.kind === 'start').slice(0, 3);
    expect(starts.map((n) => n.fireAt)).toEqual([at(9), at(15), at(20)]);
    expect(starts.every((n) => n.exact)).toBe(true);
  });

  test.each(['soft', 'medium', 'strong'] as const)('%s: রাত ১১টার পরে ডাক নেই, id আলাদা', (pushLevel) => {
    const plan = planAll(make({ pushLevel }), at(5), DAY, TZ);
    expect(plan.every((n) => localMinutesOfDay(n.fireAt, TZ) < QUIET_FROM)).toBe(true);
    expect(new Set(plan.map((n) => n.id)).size).toBe(plan.length);
  });

  test('জোরে দিলে হালকার চেয়ে বেশি ডাকে', () => {
    const count = (pushLevel: Settings['pushLevel']) => planAll(make({ pushLevel }), at(5), DAY, TZ).length;
    expect(count('soft')).toBeLessThan(count('medium'));
    expect(count('medium')).toBeLessThan(count('strong'));
  });

  test('লক্ষ্য পূরণ হলে আজ চুপ, কাল আবার', () => {
    const plan = planAll(make({}, { sessions: [session(at(6), at(10))] }), at(10, 1), DAY, TZ);
    expect(plan[0].fireAt).toBe(at(9, 0, 25));
  });

  test('কাজ চলার সময় শুধু চেক-ইন আসে', () => {
    const plan = planAll(make({}, { sessions: [session(at(9), null)] }), at(9, 1), DAY, TZ);
    const today = plan.filter((n) => n.fireAt < at(4, 0, 25));
    expect(today[0].fireAt).toBe(at(9, 25));
    expect(today.every((n) => n.data.kind === 'checkin')).toBe(true);
  });

  test('বিরতি ৫ মিনিট পেরোলে ফিরতে ডাকে', () => {
    const s = session(at(9), at(9, 20), { endedAt: null });
    expect(pausedSince(s)).toBe(at(9, 20));
    const plan = planAll(make({}, { sessions: [s] }), at(9, 21), DAY, TZ);
    expect(plan[0]).toMatchObject({ fireAt: at(9, 25), data: { kind: 'break' } });
  });

  test('শেষ সুযোগের ডাক বাকি সময় দেখে সরে', () => {
    const last = (d: AppData) => planAll(d, at(12), DAY, TZ).find((n) => n.data.kind === 'last')?.fireAt;
    expect(last(make())).toBe(at(18, 40));
    expect(last(make({}, { sessions: [session(at(6), at(8))] }))).toBe(at(20, 40));
  });
});

describe('দৈনিক সময়', () => {
  test('সব কাজের সময় মিলিয়ে দিন পূরণ হয়', () => {
    const sessions = [session(at(6), at(8)), session(at(9), at(11), { goalId: 'b' })];
    expect(dayMet(make({}, { sessions }), DAY, TZ)).toEqual({ met: true, anyGoal: true });
    expect(dayMet(make({ dailyTargetMin: 241 }, { sessions }), DAY, TZ).met).toBe(false);
  });

  test('প্রতিটা কাজ শুধু নিজের সময় দেখায়', () => {
    const d = make({}, { sessions: [session(at(6), at(7))] });
    expect(dayGoalStatuses(d, DAY, TZ).map((g) => g.done)).toEqual([MS.HOUR, 0]);
  });

  test('বোনাস একবারই', () => {
    const d = make({}, { sessions: [session(at(6), at(10))] });
    const one = settleRewards(d, DAY, TZ, at(10));
    expect(one.harvested).toBe(true);
    const two = settleRewards(one.data, DAY, TZ, at(11));
    expect(two.harvested).toBe(false);
    expect(two.data.ledger).toEqual(one.data.ledger);
  });
});

describe('চেক-ইন মিস হওয়ার পরে ফেরা', () => {
  const lost = session(at(9), null);
  test('না বললে শুধু যাচাই হওয়া সময়টুকু', () => {
    const c = closeSession(lost, at(11), DEFAULT_SETTINGS);
    expect(c.endedAt).not.toBeNull();
    expect(c.creditedMs).toBeLessThanOrEqual(30 * MS.MIN);
  });
  test('নিজে বলা সময় যোগ হয়, আসল সময়ের বেশি নয়', () => {
    expect(closeSession(lost, at(11), DEFAULT_SETTINGS, 90).creditedMs).toBe(90 * MS.MIN);
    const over = closeSession(lost, at(11), DEFAULT_SETTINGS, 900);
    expect(over.creditedMs).toBeLessThanOrEqual(120 * MS.MIN);
    const sum = [...creditedMsByDay([over], DEFAULT_SETTINGS, TZ).values()].reduce((a, b) => a + b, 0);
    expect(sum).toBeLessThanOrEqual(120 * MS.MIN);
  });
  test('চেক-ইনের জানালা', () => {
    expect(openCheckIn(lost, at(9, 10), DEFAULT_SETTINGS)).toBeNull();
    expect(openCheckIn(lost, at(9, 26), DEFAULT_SETTINGS)).not.toBeNull();
    expect(openCheckIn(lost, at(9, 45), DEFAULT_SETTINGS)).toBeNull();
  });
});

describe('অ্যাপের বাইরের অগ্রগতি', () => {
  const st = make({ checkInMinutes: 25, graceMinutes: 10 }).settings;
  const min = (m: number) => at(9) + m * MS.MIN;

  test('উত্তর না এলে প্রথম চেক-ইনের জানালা শেষে থামে', () =>
    expect(liveWindow(session(at(9), null), min(5), st)).toEqual({ start: at(9), step: 25 * MS.MIN, until: min(35) }));

  test('চেক-ইন দিলে পরের জানালা পর্যন্ত বাড়ে', () =>
    expect(liveWindow(session(at(9), null, { checkinLog: [min(26)] }), min(27), st)?.until).toBe(min(60)));

  test('সব চেক-ইন দিলেও ৪ ঘণ্টার বেশি না', () => {
    const checkinLog = Array.from({ length: 9 }, (_, i) => min(25 * (i + 1)));
    expect(liveWindow(session(at(9), null, { checkinLog }), min(230), st)?.until).toBe(min(240));
  });

  test('বিরতির আগের সময়টুকুও ব্লকে গোনা', () => {
    const s = session(at(9), null, { segments: [{ start: min(0), end: min(10) }, { start: min(20), end: null }] });
    expect(liveWindow(s, min(21), st)?.start).toBe(min(10));
  });

  test('শেষ, থামানো বা মেয়াদ পেরোনো কাজে কিছু দেখায় না', () => {
    expect(liveWindow(session(at(9), min(20)), min(21), st)).toBeNull();
    expect(liveWindow(session(at(9), null, { segments: [{ start: min(0), end: min(10) }] }), min(12), st)).toBeNull();
    expect(liveWindow(session(at(9), null), min(36), st)).toBeNull();
  });
});
