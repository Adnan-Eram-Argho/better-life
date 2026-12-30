/**
 * src/storage/store.tsx — অ্যাপের ডেটা ও সব কাজ (action)।
 *
 * প্রতিটি বদল একই পথে যায়: ডেটা বদলাও → বোনাস হিসাব → মেমরি → স্টোরেজ →
 * নোটিফিকেশন মেলাও। স্ক্রিনগুলোকে তাই আলাদা করে শিডিউল করতে হয় না।
 */

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AppData, CheckIn, DayKey, Goal, Session, Settings } from '../logic/types';
import { loadDb, saveDb } from './db';
import { dayKeyOf } from '../logic/time';
import { checkinInWindow, closeDaysUpTo } from '../logic/streak';
import { activeSegment, closeSession, openCheckIn, reconcileSession } from '../logic/session';
import { appendLedger, blockEntriesForSession, creditedMsByDay, NOTE_BONUS, rollSurprise, totalGrains } from '../logic/grains';
import { emblemsAfterSession, stageFor, runningSession } from '../logic/progress';
import { settleRewards } from '../logic/rewards';
import { dismissCheckins, syncNotifications } from '../notifications/scheduler';

export const deviceTz = () => -new Date().getTimezoneOffset();

export interface EndSessionResult {
  sessionId: string;
  creditedMs: number;
  grains: number;
  surprise: number;
  stage: number;
}

export interface Actions {
  startSession: (goalId: string) => void;
  pause: () => void;
  resume: () => void;
  confirmCheckIn: () => boolean;
  endSession: (claimedMinutes?: number) => EndSessionResult | null;
  setNote: (sessionId: string, note: string) => void;
  addCheck: (goalId: string, edited?: boolean) => void;
  removeCheck: (goalId: string) => void;
  addGoal: (goal: Goal) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  setSettings: (patch: Partial<Settings>) => void;
  replaceAll: (data: AppData) => Promise<void>;
  resyncNotifications: () => Promise<void>;
  clearHarvest: () => void;
}

export interface StoreValue {
  data: AppData | null;
  tz: number;
  todayKey: DayKey;
  restoredFromBackup: boolean;
  saveError: string | null;
  /** দিনের লক্ষ্য এইমাত্র পূরণ হয়েছে, উদযাপন দেখাও */
  harvest: boolean;
  actions: Actions;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** চলতি সময়; অ্যাপ সামনে থাকলেই টিক করে */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      setNow(Date.now());
      timer ??= setInterval(() => setNow(Date.now()), everyMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    start();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [everyMs]);
  return now;
}

/** অ্যাপ সামনে আছে কি না (অ্যানিমেশন থামাতে) */
export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

const keyFor = (d: AppData, now: number) => dayKeyOf(now, d.settings.dayStartHour, deviceTz());

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [todayKey, setTodayKey] = useState<DayKey>('');
  const [restoredFromBackup, setRestored] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [harvest, setHarvest] = useState(false);
  const current = useRef<AppData | null>(null);

  const [actions, internals] = useMemo(() => {
    let writes: Promise<void> = Promise.resolve();

    const put = (next: AppData): Promise<void> => {
      current.current = next;
      setData(next);
      setTodayKey(keyFor(next, Date.now()));
      writes = writes
        .then(() => saveDb(next))
        .then(() => setSaveError(null))
        .catch((e: unknown) => setSaveError(e instanceof Error ? e.message : String(e)));
      void syncNotifications(next, keyFor(next, Date.now()), deviceTz());
      return writes;
    };

    const mutate = (fn: (d: AppData, now: number) => AppData) => {
      const d = current.current;
      if (!d) return;
      const now = Date.now();
      const changed = fn(d, now);
      if (changed === d) return;
      const settled = settleRewards(changed, keyFor(changed, now), deviceTz(), now);
      if (settled.harvested) setHarvest(true);
      void put(settled.data);
    };

    const patchRunning = (fn: (s: Session, now: number) => Session) =>
      mutate((d, now) => {
        const s = runningSession(d);
        if (!s) return d;
        const next = fn(s, now);
        return next === s ? d : { ...d, sessions: d.sessions.map((x) => (x.id === s.id ? next : x)) };
      });

    /** দিন বদলেছে কি না দেখে আগের দিনগুলো বন্ধ করা; অ্যাপ সামনে এলেই চলে */
    const refreshDay = () => {
      const d = current.current;
      if (!d) return;
      const tk = keyFor(d, Date.now());
      const closed = closeDaysUpTo(d, tk, deviceTz());
      if (closed.newlyClosed.length > 0) void put(closed.data);
      else {
        setTodayKey(tk);
        void syncNotifications(d, tk, deviceTz());
      }
    };

    const load = async () => {
      const res = await loadDb();
      setRestored(res.restoredFromBackup);
      const closed = closeDaysUpTo(res.data, keyFor(res.data, Date.now()), deviceTz());
      await put(closed.data);
    };

    const api: Actions = {
      startSession: (goalId) =>
        mutate((d, now) => {
          if (runningSession(d)) return d;
          const s: Session = {
            id: `s-${now}-${Math.floor(Math.random() * 10000)}`,
            goalId,
            startedAt: now,
            segments: [{ start: now, end: null }],
            lastCheckInAt: null,
            endedAt: null,
            note: null,
            creditedMs: 0,
            manualAdjustMs: 0,
            checkinLog: [],
            flags: {},
          };
          return { ...d, sessions: [...d.sessions, s] };
        }),

      pause: () =>
        patchRunning((s, now) => {
          const seg = activeSegment(s);
          return seg ? { ...s, segments: [...s.segments.slice(0, -1), { start: seg.start, end: now }] } : s;
        }),

      resume: () =>
        patchRunning((s, now) => (activeSegment(s) ? s : { ...s, segments: [...s.segments, { start: now, end: null }] })),

      confirmCheckIn: () => {
        let ok = false;
        mutate((d, now) => {
          const s = runningSession(d);
          if (!s || !openCheckIn(s, now, d.settings)) return d;
          ok = true;
          const next: Session = { ...s, lastCheckInAt: now, checkinLog: [...s.checkinLog, now] };
          // পুরস্কার সাথে সাথে; একই key সেশন শেষে আবার গোনা হয় না
          const credited = reconcileSession(next, now + d.settings.graceMinutes * 60_000, d.settings).creditedMs;
          const { ledger } = appendLedger(
            d.ledger,
            blockEntriesForSession({ ...next, creditedMs: credited }, d.settings, deviceTz())
          );
          return { ...d, ledger, sessions: d.sessions.map((x) => (x.id === s.id ? next : x)) };
        });
        void dismissCheckins();
        return ok;
      },

      endSession: (claimedMinutes) => {
        let result: EndSessionResult | null = null;
        mutate((d, now) => {
          const s = runningSession(d);
          if (!s) return d;
          const tz = deviceTz();
          const ended = closeSession(s, now, d.settings, claimedMinutes);
          const sessions = d.sessions.map((x) => (x.id === s.id ? ended : x));
          const before = totalGrains(d.ledger.filter((e) => !e.key.startsWith(`session:${s.id}:`)));
          const entries = blockEntriesForSession(ended, d.settings, tz);
          const surprise = ended.creditedMs >= 5 * 60_000 ? rollSurprise(`surprise-${s.id}`) : 0;
          const dayKey = keyFor(d, now);
          if (surprise > 0) {
            entries.push({ key: `surprise:${s.id}`, dayKey, kind: 'surprise', amount: surprise, at: now });
          }
          const { ledger } = appendLedger(d.ledger, entries);
          const today =
            creditedMsByDay(sessions.filter((x) => x.goalId === s.goalId), d.settings, tz).get(dayKey) ?? 0;
          const { stage, progress } = stageFor(today, d.settings);
          const goal = d.goals.find((g) => g.id === s.goalId);
          result = {
            sessionId: s.id,
            creditedMs: ended.creditedMs,
            grains: totalGrains(ledger) - before,
            surprise,
            stage,
          };
          return {
            ...d,
            sessions,
            ledger,
            field:
              ended.creditedMs >= 60_000
                ? emblemsAfterSession(d.field, s.goalId, goal?.plantType ?? 'paddy', stage, progress, now, 24)
                : d.field,
          };
        });
        void dismissCheckins();
        return result;
      },

      setNote: (sessionId, note) =>
        mutate((d, now) => {
          const text = note.trim();
          if (!text) return d;
          const { ledger } = appendLedger(d.ledger, [
            { key: `note:${sessionId}`, dayKey: keyFor(d, now), kind: 'note', amount: NOTE_BONUS, at: now },
          ]);
          return { ...d, ledger, sessions: d.sessions.map((s) => (s.id === sessionId ? { ...s, note: text } : s)) };
        }),

      addCheck: (goalId, edited = false) =>
        mutate((d, now) => {
          const g = d.goals.find((x) => x.id === goalId);
          if (!g) return d;
          const dayKey = keyFor(d, now);
          const c: CheckIn = { goalId, dayKey, timestamp: now, edited };
          const same = (x: CheckIn) => x.goalId === goalId && x.dayKey === dayKey;
          if (g.type === 'DAILY_CHECK') {
            if (d.checkins.some((x) => same(x) && checkinInWindow(x, g, deviceTz()))) return d;
            return { ...d, checkins: [...d.checkins.filter((x) => !same(x)), c] };
          }
          return { ...d, checkins: [...d.checkins, c] };
        }),

      removeCheck: (goalId) =>
        mutate((d, now) => {
          const dayKey = keyFor(d, now);
          const i = d.checkins.findLastIndex((x) => x.goalId === goalId && x.dayKey === dayKey);
          return i < 0 ? d : { ...d, checkins: d.checkins.filter((_, k) => k !== i) };
        }),

      addGoal: (goal) => mutate((d) => ({ ...d, goals: [...d.goals, goal] })),
      updateGoal: (id, patch) =>
        mutate((d) => ({ ...d, goals: d.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      setSettings: (patch) => mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      replaceAll: async (next) => {
        const closed = closeDaysUpTo(next, keyFor(next, Date.now()), deviceTz());
        await put(closed.data);
      },
      resyncNotifications: async () => {
        const d = current.current;
        if (d) await syncNotifications(d, keyFor(d, Date.now()), deviceTz());
      },
      clearHarvest: () => setHarvest(false),
    };
    return [api, { load, refreshDay }] as const;
  }, []);

  useEffect(() => {
    void internals.load();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') internals.refreshDay();
    });
    // অ্যাপ খোলা অবস্থায় দিন বদলালে
    const timer = setInterval(() => {
      const d = current.current;
      if (d && AppState.currentState === 'active' && !d.dayStats[keyFor(d, Date.now())]) internals.refreshDay();
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [internals]);

  const value = useMemo<StoreValue>(
    () => ({ data, tz: deviceTz(), todayKey, restoredFromBackup, saveError, harvest, actions }),
    [data, todayKey, restoredFromBackup, saveError, harvest, actions]
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
