/**
 * src/storage/store.ts — AppData-র React store + সব mutation action।
 *
 * স্টোরেজ ও নোটিফিকেশন লেয়ার আলাদা রাখা হয়েছে যাতে ভবিষ্যতে
 * (উইজেট, foreground service ইত্যাদি) সহজে যোগ করা যায়।
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import type { AppData, DayKey, Goal, Session } from '../logic/types';
import { loadDb, saveDb } from './db';
import { dayKeyOf, MS } from '../logic/time';
import { closeDaysUpTo } from '../logic/streak';
import {
  activeSegment,
  finalizeSessionCredit,
  reconcileSession,
} from '../logic/session';
import { appendLedger, blockEntriesForSession, rollSurprise } from '../logic/grains';
import { fieldPlantAfterSession, plantStageFor, runningSession, todayProgress } from '../logic/progress';
import { planAllForOpen, refreshEveningReminder } from '../logic/reminders';
import { schedulePlanned, cancelIds, reschedule } from '../notifications/scheduler';
import { notificationPermissionReady } from '../notifications/permissions';

export interface StoreValue {
  data: AppData | null;
  ready: boolean;
  restoredFromBackup: boolean;
  now: number;
  tz: number;
  todayKey: DayKey;
  /** সব লেখার প্রবেশদ্বার — saveDb হয়ে যায় */
  mutate: (fn: (d: AppData) => AppData) => Promise<void>;
  refreshReminders: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

let appVisible = true;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [ready, setReady] = useState(false);
  const [restoredFromBackup, setRestoredFromBackup] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const dataRef = useRef<AppData | null>(null);
  dataRef.current = data;

  const tz = useMemo(() => -new Date().getTimezoneOffset(), []);
  const todayKey = useMemo(
    () => (data ? dayKeyOf(now, data.settings.dayStartHour, tz) : ''),
    [data, now, tz]
  );

  // ঘড়ি শুধু অ্যাপ দৃশ্যমান থাকলে টিক করে
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      appVisible = state === 'active';
      if (appVisible) setNow(Date.now());
    });
    const timer = setInterval(() => {
      if (appVisible) setNow(Date.now());
    }, 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  // লোড + lazy day-close + নোটিফিকেশন পুনঃশিডিউল
  useEffect(() => {
    (async () => {
      const res = await loadDb();
      setRestoredFromBackup(res.restoredFromBackup);
      let d = res.data;
      const tk = dayKeyOf(Date.now(), d.settings.dayStartHour, tz);
      const closed = closeDaysUpTo(d, tk, tz);
      d = closed.data;
      if (closed.newlyClosed.length > 0 || closed.freezeSpentOn.length > 0 || res.restoredFromBackup) {
        try {
          await saveDb(d);
        } catch {
          // সেভ ব্যর্থ হলে ইন-মেমরি ডেটা তো আছে
        }
      }
      setData(d);
      setReady(true);
      const ok = await notificationPermissionReady();
      if (ok) {
        try {
          const plan = planAllForOpen(d, Date.now(), tk, tz);
          await reschedule(plan);
        } catch {
          // নোটিফিকেশন ব্যর্থ হলেও অ্যাপ চলবে
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshReminders = useCallback(async () => {
    const d = dataRef.current;
    if (!d) return;
    const ok = await notificationPermissionReady();
    if (!ok) return;
    const tk = dayKeyOf(Date.now(), d.settings.dayStartHour, tz);
    const ev = refreshEveningReminder(d, Date.now(), tk, tz);
    try {
      if (ev) await reschedule([ev]);
    } catch {
      // নীরবে থাকো
    }
  }, [tz]);

  const mutate = useCallback(
    async (fn: (d: AppData) => AppData) => {
      const d = dataRef.current;
      if (!d) return;
      const next = fn(d);
      setData(next);
      try {
        await saveDb(next);
      } catch {
        // স্টোরেজ ভরে গেছে — UI-তে বার্তা দেখানোর দায় স্ক্রিনের
      }
    },
    []
  );

  const value: StoreValue = useMemo(
    () => ({ data, ready, restoredFromBackup, now, tz, todayKey, mutate, refreshReminders }),
    [data, ready, restoredFromBackup, now, todayKey, mutate, refreshReminders]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/* ---------- অ্যাকশন হেল্পার ---------- */

/** চলমান সেশন থামিয়ে চূড়ান্ত করা (নতুন শুরুর আগে); ledger ও ক্ষেত আপডেট */
function stopSessionInPlace(d: AppData, s: Session, nowT: number): Session | null {
  void d;
  void nowT;
  return null; // বাস্তবায়ন actions.ts-এ
}

export interface EndSessionResult {
  creditedMs: number;
  grains: number;
  stage: number;
  progress: number;
  surprise: number;
}

export function makeSessionActions(mutate: (fn: (d: AppData) => AppData) => Promise<void>) {
  return {
    /** নতুন সেশন শুরু */
    startSession: async (goalId: string): Promise<void> => {
      await mutate((d) => {
        const nowT = Date.now();
        // একসাথে একটাই TIMER: আগেরটা থামানো হয়েছে (UI আগে জিজ্ঞেস করে)
        const s: Session = {
          id: `s-${nowT}-${Math.floor(Math.random() * 10000)}`,
          goalId,
          startedAt: nowT,
          segments: [{ start: nowT, end: null }],
          lastCheckInAt: null,
          endedAt: null,
          note: null,
          creditedMs: 0,
          manualAdjustMs: 0,
          checkinLog: [],
          flags: {},
        };
        return { ...d, sessions: [...d.sessions, s] };
      });
      // চেক-ইন শৃঙ্খল শিডিউল হবে refreshNotifications দিয়ে (UI কল করবে)
    },

    /** বিরতি: চলমান সেগমেন্ট বন্ধ */
    pauseSession: async (): Promise<void> => {
      await mutate((d) => {
        const cur = runningSession(d);
        if (!cur) return d;
        const seg = activeSegment(cur);
        if (!seg) return d;
        const nowT = Date.now();
        const sessions = d.sessions.map((s) =>
          s.id === cur.id
            ? { ...s, segments: [...s.segments.slice(0, -1), { start: seg.start, end: nowT }] }
            : s
        );
        return { ...d, sessions };
      });
    },

    /** আবার শুরু: নতুন সেগমেন্ট খোলা */
    resumeSession: async (): Promise<void> => {
      await mutate((d) => {
        const cur = runningSession(d);
        if (!cur || activeSegment(cur)) return d;
        const nowT = Date.now();
        const sessions = d.sessions.map((s) =>
          s.id === cur.id ? { ...s, segments: [...s.segments, { start: nowT, end: null }] } : s
        );
        return { ...d, sessions };
      });
    },

    /** চেক-ইন নিশ্চিত: timestamp log-এ */
    confirmCheckIn: async (sessionId: string): Promise<void> => {
      await mutate((d) => {
        const nowT = Date.now();
        const sessions = d.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                lastCheckInAt: nowT,
                checkinLog: [...(s.checkinLog ?? []), nowT].sort((a, b) => a - b),
              }
            : s
        );
        return { ...d, sessions };
      });
    },

    /** সেশন শেষ: ক্রেডিট চূড়ান্ত, দানা, ক্ষেতে গাছ */
    endSession: async (sessionId: string, note: string | null): Promise<EndSessionResult> => {
      let result: EndSessionResult = { creditedMs: 0, grains: 0, stage: 0, progress: 0, surprise: 0 };
      await mutate((d) => {
        const s = d.sessions.find((x) => x.id === sessionId);
        if (!s || s.endedAt != null) return d;
        const nowT = Date.now();
        const ended: Session = {
          ...s,
          endedAt: nowT,
          note: note ?? s.note,
          segments: s.segments.map((seg) => (seg.end == null ? { ...seg, end: nowT } : seg)),
        };
        const credited = finalizeSessionCredit(ended, nowT, d.settings);
        ended.creditedMs = credited;
        const tz = -new Date().getTimezoneOffset();
        const todayKey = dayKeyOf(nowT, d.settings.dayStartHour, tz);
        // ঐ গোলের আজকের মোট ক্রেডিট → ধাপ
        const dayCredited =
          d.sessions
            .filter((x) => x.goalId === ended.goalId && x.endedAt != null)
            .reduce((sum, x) => sum + x.creditedMs, 0) + credited;
        const { stage, progress } = plantStageFor(dayCredited, d.settings);
        // দানা
        const entries = blockEntriesForSession(ended, d.settings, tz);
        const surprise = rollSurprise(`surprise-${ended.id}`);
        if (surprise > 0) {
          entries.push({
            key: `surprise:${ended.id}`,
            dayKey: todayKey,
            kind: 'surprise',
            amount: surprise,
            at: nowT,
            meta: { surprise },
          });
        }
        if (note && note.trim().length > 0) {
          entries.push({
            key: `note:${ended.id}`,
            dayKey: todayKey,
            kind: 'note',
            amount: 1,
            at: nowT,
          });
        }
        const { ledger, added } = appendLedger(d.ledger, entries);
        const goal = d.goals.find((g) => g.id === ended.goalId);
        const field = fieldPlantAfterSession(
          d.field,
          ended.goalId,
          goal?.plantType ?? 'paddy',
          stage,
          progress,
          nowT,
          24
        );
        result = {
          creditedMs: credited,
          grains: added.reduce((sum, e) => sum + e.amount, 0),
          stage,
          progress,
          surprise,
        };
        return {
          ...d,
          sessions: d.sessions.map((x) => (x.id === ended.id ? ended : x)),
          ledger,
          field,
        };
      });
      return result;
    },

    /** ফিরে এসে সংশোধন: ম্যানুয়াল সময় (অতিবাহিতের বেশি নয়) */
    adjustSessionManually: async (sessionId: string, minutes: number): Promise<void> => {
      await mutate((d) => {
        const nowT = Date.now();
        const sessions = d.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const seg = activeSegment(s);
          const elapsed = seg ? nowT - seg.start : 0;
          const capped = Math.min(minutes * MS.MIN, elapsed);
          return {
            ...s,
            manualAdjustMs: Math.max(0, capped),
            creditedMs: Math.min(s.creditedMs + Math.max(0, capped), 4 * MS.HOUR),
            flags: { ...s.flags, manual: true },
          };
        });
        return { ...d, sessions };
      });
    },
  };
}

/** আজকের রিমাইন্ডার-সহ সব নোটিফিকেশন পুনঃশিডিউল (progress বদলালে) */
export async function refreshNotifications(
  data: AppData,
  tz: number
): Promise<void> {
  const ok = await notificationPermissionReady();
  if (!ok) return;
  const todayKey = dayKeyOf(Date.now(), data.settings.dayStartHour, tz);
  try {
    const plan = planAllForOpen(data, Date.now(), todayKey, tz);
    await reschedule(plan);
  } catch {
    // নীরবে থাকো
  }
}

export { appVisible };

// re-export সুবিধার জন্য
export { todayProgress, runningSession };
