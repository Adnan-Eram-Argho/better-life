/**
 * src/notifications/permissions.ts — Android পারমিশন ও চ্যানেল।
 *
 * POST_NOTIFICATIONS (Android 13+) রানটাইমে চাইতে হয়।
 * USE_EXACT_ALARM (Android 13+) ইনস্টলেই পাওয়া যায়; Android 12-এ
 * SCHEDULE_EXACT_ALARM লাগে। দুটোই app.json-এ আছে।
 */

import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { CHECKIN_CHANNEL, ONGOING_CHANNEL, PRAYER_CHANNEL, REMINDER_CHANNEL, SILENT_CHANNEL, START_CHANNEL } from '../logic/reminders';

export interface PermissionState {
  notifications: boolean;
  canAskAgain: boolean;
  exactAlarm: boolean;
}

const WEB_STATE: PermissionState = { notifications: false, canAskAgain: false, exactAlarm: true };
export const ACTION_START = 'start-now';
export const ACTION_YES = 'still-working';
let channels: Promise<void> | null = null;

async function createChannels(): Promise<void> {
  const loud = {
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 90, 180],
    lightColor: '#F5B62E',
  };
  await Notifications.setNotificationChannelAsync(START_CHANNEL, {
    name: 'কাজে বসার ডাক',
    ...loud,
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 700],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL, {
    name: 'নামাজের সময়',
    ...loud,
    importance: Notifications.AndroidImportance.MAX,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: 'মনে করানো', ...loud });
  await Notifications.setNotificationChannelAsync(CHECKIN_CHANNEL, { name: 'কাজের মাঝে চেক-ইন', ...loud });
  await Notifications.setNotificationChannelAsync(SILENT_CHANNEL, {
    name: 'রাতের নীরব চেক-ইন',
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
  });
  await Notifications.setNotificationChannelAsync(ONGOING_CHANNEL, {
    name: 'চলমান কাজ',
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
  });
  await Notifications.setNotificationCategoryAsync('start', [
    { identifier: ACTION_START, buttonTitle: 'শুরু করছি', options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('checkin', [
    { identifier: ACTION_YES, buttonTitle: 'হ্যাঁ, করছি', options: { opensAppToForeground: true } },
  ]);
  for (const old of ['reminders', 'checkins', 'silent']) {
    await Notifications.deleteNotificationChannelAsync(old).catch(() => undefined);
  }
}

export function ensureChannels(): Promise<void> {
  if (!channels) {
    channels = createChannels().catch((e) => {
      channels = null;
      throw e;
    });
  }
  return channels;
}

async function exactAlarmGranted(): Promise<boolean> {
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true; // পুরনো Android-এ এই পারমিশন নেই
  }
}

export async function getPermissionState(): Promise<PermissionState> {
  if (Platform.OS === 'web') return WEB_STATE;
  const p = await Notifications.getPermissionsAsync();
  return { notifications: p.granted, canAskAgain: p.canAskAgain, exactAlarm: await exactAlarmGranted() };
}

export async function requestPermissions(): Promise<PermissionState> {
  if (Platform.OS === 'web') return WEB_STATE;
  await ensureChannels(); // চ্যানেল না থাকলে Android 13+ প্রম্পট দেখায় না
  const p = await Notifications.requestPermissionsAsync();
  return { notifications: p.granted, canAskAgain: p.canAskAgain, exactAlarm: await exactAlarmGranted() };
}

export async function requestExactAlarm(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.requestExactAlarmPermissionsAsync().catch(() => undefined);
}

export async function notificationPermissionReady(): Promise<boolean> {
  try {
    return (await getPermissionState()).notifications;
  } catch {
    return false;
  }
}

export function openAppSettings(): void {
  Linking.openSettings().catch(() => undefined);
}

/** ব্যাটারি অপ্টিমাইজেশনের তালিকা; না খুললে অ্যাপের সেটিংস */
export function openBatterySettings(): void {
  Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(openAppSettings);
}
