/**
 * src/notifications/scheduler.ts — প্ল্যান করা নোটিফিকেশন শিডিউল/বাতিল।
 *
 * শনাক্তকরণ: প্রতিটি প্ল্যানের id-এর উপর ভিত্তি করে স্থির identifier ব্যবহার
 * করা হয় যাতে reschedule নির্ভরযোগ্য হয়। শুধুমাত্র এই অ্যাপের নোটিফিকেশন
 * স্পর্শ করা হয় (dhankhet: প্রিফিক্স)।
 */

import * as Notifications from 'expo-notifications';
import type { PlannedNotification } from '../logic/reminders';

const ID_PREFIX = 'dhankhet:';

function stableId(p: PlannedNotification): string {
  return `${ID_PREFIX}${p.id}`;
}

function contentOf(p: PlannedNotification): Notifications.NotificationContentInput {
  return {
    title: p.title,
    body: p.body,
    sound: p.channelId === 'silent' ? undefined : 'default',
    data: (p.data ?? {}) as Record<string, string>,
  };
}

function triggerOf(p: PlannedNotification): Notifications.NotificationTriggerInput {
  return {
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date: new Date(p.fireAt),
    channelId: p.channelId,
  };
}

/** একটা প্ল্যান শিডিউল (একই id থাকলে আগে বাতিল) */
export async function schedulePlanned(p: PlannedNotification): Promise<void> {
  const id = stableId(p);
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: contentOf(p),
    trigger: triggerOf(p),
  });
}

/** একাধিক প্ল্যান শিডিউল */
export async function schedulePlannedAll(list: PlannedNotification[]): Promise<void> {
  for (const p of list) {
    await schedulePlanned(p);
  }
}

/** নির্দিষ্ট id বাতিল */
export async function cancelIds(ids: string[]): Promise<void> {
  for (const raw of ids) {
    await Notifications.cancelScheduledNotificationAsync(`${ID_PREFIX}${raw}`).catch(() => undefined);
  }
}

/** এই অ্যাপের সব শিডিউল বাতিল করে নতুন প্ল্যান বসানো */
export async function reschedule(list: PlannedNotification[]): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const keep = new Set(list.map((p) => stableId(p)));
  for (const n of scheduled) {
    if (n.identifier.startsWith(ID_PREFIX) && !keep.has(n.identifier)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined);
    }
  }
  for (const p of list) {
    await schedulePlanned(p);
  }
}

/** এই অ্যাপের সব শিডিউল বাতিল (সেশন শেষে) */
export async function cancelAllAppNotifications(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.identifier.startsWith(ID_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined);
    }
  }
}

/** সেশন চলাকালীন নোটিফিকেশন handler (foreground-এও দেখানো) */
export function setupNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** নোটিফিকেশন ট্যাপে deep-link (dhankhet:// স্কিম) */
export function setupNotificationResponseListener(
  onUrl: (url: string) => void
): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const url = (response.notification.request.content.data as { url?: string })?.url;
    if (typeof url === 'string' && url.length > 0) onUrl(url);
  });
  return () => sub.remove();
}
