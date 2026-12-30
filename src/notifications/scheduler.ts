/**
 * src/notifications/scheduler.ts — প্ল্যানের সাথে ফোনের শিডিউল মিলিয়ে রাখা।
 *
 * বাকি অ্যাপ শুধু syncNotifications(সর্বশেষ ডেটা) ডাকে। কী থাকা উচিত তা
 * planAll ঠিক করে; এখানে শুধু তফাতটুকু বসানো/বাতিল হয়। কল একটার পর একটা
 * চলে, তাই দ্রুত কয়েকবার বদলালেও শেষ অবস্থাটাই থাকে।
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { AppData, DayKey } from '../logic/types';
import { ONGOING_CHANNEL, planAll, type PlannedNotification } from '../logic/reminders';
import { startLiveProgress, stopLiveProgress } from '../../modules/nothing-glyph';
import { activeSegment, liveWindow } from '../logic/session';
import { runningSession } from '../logic/progress';
import { formatTimestampBn } from '../logic/bn';
import { ACTION_START, ACTION_YES, ensureChannels, notificationPermissionReady } from './permissions';

const ID_PREFIX = 'dhankhet:';
const ONGOING_ID = `${ID_PREFIX}ongoing`;
const TEST_ID = `${ID_PREFIX}test`;

/** এই রানে কোন id কী বিষয়বস্তু নিয়ে বসানো আছে */
const applied = new Map<string, string>();
let ongoingShown: string | null = null;
let queue: Promise<void> = Promise.resolve();
let latest: { data: AppData; todayKey: DayKey; tz: number } | null = null;

const signature = (p: PlannedNotification) => `${p.fireAt}|${p.channelId}|${p.title}|${p.body}`;

export async function schedulePlanned(p: PlannedNotification): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: `${ID_PREFIX}${p.id}`,
    content: {
      title: p.title,
      body: p.body,
      data: { ...p.data },
      ...(p.category ? { categoryIdentifier: p.category } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(p.fireAt),
      channelId: p.channelId,
      // alarmClock ব্যাটারি অপ্টিমাইজেশনে আটকায় না; তাই জরুরি ডাকগুলোয়
      delivery: p.exact ? 'alarmClock' : 'bestEffort',
    },
  });
}

async function apply(): Promise<void> {
  const job = latest;
  latest = null;
  if (!job || Platform.OS === 'web') return;
  if (!(await notificationPermissionReady())) {
    applied.clear();
    return;
  }
  await ensureChannels();
  const { data, todayKey, tz } = job;
  const plan = planAll(data, Date.now(), todayKey, tz);
  const wanted = new Set(plan.map((p) => `${ID_PREFIX}${p.id}`));

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const onDevice = new Set(existing.map((n) => n.identifier));
  for (const id of onDevice) {
    if (id.startsWith(ID_PREFIX) && id !== TEST_ID && !wanted.has(id)) {
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
      applied.delete(id);
    }
  }
  for (const p of plan) {
    const id = `${ID_PREFIX}${p.id}`;
    const sig = signature(p);
    if (onDevice.has(id) && applied.get(id) === sig) continue;
    try {
      await schedulePlanned(p); // একই identifier আগেরটার জায়গা নেয়
      applied.set(id, sig);
    } catch {
      applied.delete(id); // একটা ব্যর্থ হলেও বাকিগুলো বসবে
    }
  }
  await syncOngoing(data, tz);
}

/** "কাজ চলছে" স্থায়ী নোটিফিকেশন */
async function syncOngoing(data: AppData, tz: number): Promise<void> {
  const s = runningSession(data);
  const seg = s ? activeSegment(s) : null;
  if (!s || !seg) {
    ongoingShown = null;
    stopLiveProgress();
    await Notifications.dismissNotificationAsync(ONGOING_ID).catch(() => undefined);
    return;
  }
  const goal = data.goals.find((g) => g.id === s.goalId);
  const title = goal ? `কাজ চলছে: ${goal.title}` : 'কাজ চলছে';
  const live = data.settings.glyphLights ? liveWindow(s, Date.now(), data.settings) : null;
  const key = `${s.id}:${seg.start}:${title}:${live ? `${live.step}:${live.until}` : ''}`;
  if (ongoingShown === key) return;
  if (live && startLiveProgress({ ...live, channel: ONGOING_CHANNEL, title, text: 'এই ব্লকের বাকি সময়' })) {
    await Notifications.dismissNotificationAsync(ONGOING_ID).catch(() => undefined);
    ongoingShown = key;
    return;
  }
  stopLiveProgress();
  await Notifications.scheduleNotificationAsync({
    identifier: ONGOING_ID,
    content: {
      title,
      body: `শুরু ${formatTimestampBn(seg.start, tz)}-এ`,
      sticky: true,
      autoDismiss: false,
      data: { url: '/', kind: 'ongoing' },
    },
    trigger: { channelId: ONGOING_CHANNEL },
  });
  ongoingShown = key;
}

/** ডেটা বদলালেই ডাকো; সবসময় সর্বশেষটাই কার্যকর হয় */
export function syncNotifications(data: AppData, todayKey: DayKey, tz: number): Promise<void> {
  latest = { data, todayKey, tz };
  queue = queue.then(apply).catch(() => undefined);
  return queue;
}

/** উত্তর দেওয়া হয়ে গেলে পুরনো চেক-ইন বার্তাগুলো সরাও */
export async function dismissCheckins(): Promise<void> {
  if (Platform.OS === 'web') return;
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  for (const n of shown) {
    if (n.request.identifier.startsWith(`${ID_PREFIX}checkin-`)) {
      await Notifications.dismissNotificationAsync(n.request.identifier).catch(() => undefined);
    }
  }
}

export interface ScheduleSummary {
  count: number;
  nextAt: number | null;
}

/** সেটিংসে দেখানোর জন্য: ফোনে আসলে কী বসানো আছে */
export async function scheduleSummary(): Promise<ScheduleSummary> {
  if (Platform.OS === 'web') return { count: 0, nextAt: null };
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const times = all
    .map((n) => {
      const t = n.trigger as { value?: number; date?: number | Date } | null;
      const v = t?.value ?? t?.date;
      return v == null ? NaN : Number(v);
    })
    .filter((v) => Number.isFinite(v) && v > Date.now());
  return { count: all.length, nextAt: times.length > 0 ? Math.min(...times) : null };
}

export function setupNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const quiet = (n.request.content.data as { kind?: string })?.kind === 'ongoing';
      return { shouldShowBanner: !quiet, shouldShowList: true, shouldPlaySound: !quiet, shouldSetBadge: false };
    },
  });
}

/** নোটিফিকেশন ট্যাপ। অ্যাপ বন্ধ অবস্থায় ট্যাপ করলেও ধরা পড়ে। */
export function listenForTaps(onUrl: (url: string) => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  let lastHandled: string | null = null;
  const handle = (r: Notifications.NotificationResponse | null) => {
    if (!r) return;
    const key = `${r.notification.request.identifier}:${r.notification.date}`;
    if (key === lastHandled) return;
    lastHandled = key;
    let url = (r.notification.request.content.data as { url?: string })?.url;
    if (r.actionIdentifier === ACTION_START) url = '/?start=1';
    if (r.actionIdentifier === ACTION_YES) url = '/checkin?yes=1';
    Notifications.clearLastNotificationResponse();
    if (url) onUrl(url);
  };
  handle(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
