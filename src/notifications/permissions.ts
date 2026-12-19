/**
 * src/notifications/permissions.ts — Android নোটিফিকেশন পারমিশন ও চ্যানেল।
 *
 * Android 13+: POST_NOTIFICATIONS রানটাইম পারমিশন।
 * Android 12+: SCHEDULE_EXACT_ALARM (app.json-এ declared; চ্যানেল তৈরির পর request)।
 * প্রত্যাখ্যাত হলে অ্যাপ ক্র্যাশ নয় — সেটিংসে নিয়ে যাওয়ার তথ্য UI দেখায়।
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { CHECKIN_CHANNEL, REMINDER_CHANNEL, SILENT_CHANNEL } from '../logic/reminders';

export interface PermissionState {
  /** নোটিফিকেশন দেখানো যাবে */
  notifications: boolean;
  canAskAgain: boolean;
  /** exact alarm অনুমোদিত (Android 12+) */
  exactAlarm: boolean;
}

let channelsReady = false;

/** চ্যানেল তৈরি (Android 13-এ পারমিশন প্রম্পট এদের পরেই আসে) */
export async function ensureChannels(): Promise<void> {
  if (channelsReady) return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'রিমাইন্ডার',
    description: 'সকাল-সন্ধ্যার রিমাইন্ডার',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 120, 80, 120],
    lightColor: '#F4B076',
  });
  await Notifications.setNotificationChannelAsync(CHECKIN_CHANNEL, {
    name: 'চেক-ইন',
    description: 'কাজ চলাকালীন "এখনো কাজ করছো?" প্রশ্ন',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 120, 80, 120],
    lightColor: '#E8C97A',
  });
  await Notifications.setNotificationChannelAsync(SILENT_CHANNEL, {
    name: 'নীরব (রাত)',
    description: 'রাত ১১টার পরের নীরব নোটিফিকেশন',
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    vibrationPattern: [0],
    lightColor: '#7A86A8',
  });
  channelsReady = true;
}

export async function getPermissionState(): Promise<PermissionState> {
  if (Platform.OS !== 'android') {
    return { notifications: true, canAskAgain: false, exactAlarm: true };
  }
  await ensureChannels();
  const perm = await Notifications.getPermissionsAsync();
  let exactAlarm = true;
  try {
    const ea = await Notifications.getExactAlarmPermissionsAsync?.();
    if (ea) exactAlarm = ea.granted;
  } catch {
    // পুরনো Android বা API নেই — bestEffort delivery তো হবেই
  }
  return {
    notifications: perm.granted || perm.status === Notifications.PermissionStatus.GRANTED,
    canAskAgain: perm.canAskAgain !== false,
    exactAlarm,
  };
}

/** রানটাইম পারমিশন চাওয়া (প্রথম সেশন শুরুর আগে একবার) */
export async function requestPermissions(): Promise<PermissionState> {
  if (Platform.OS !== 'android') {
    return { notifications: true, canAskAgain: false, exactAlarm: true };
  }
  await ensureChannels();
  const perm = await Notifications.requestPermissionsAsync();
  let exactAlarm = true;
  try {
    const ea = await Notifications.getExactAlarmPermissionsAsync?.();
    if (ea && !ea.granted && ea.canAskAgain) {
      await Notifications.requestExactAlarmPermissionsAsync?.();
      const ea2 = await Notifications.getExactAlarmPermissionsAsync?.();
      if (ea2) exactAlarm = ea2.granted;
    } else if (ea) {
      exactAlarm = ea.granted;
    }
  } catch {
    // exact alarm ছাড়া bestEffort-ই চলবে
  }
  return {
    notifications: perm.granted || perm.status === Notifications.PermissionStatus.GRANTED,
    canAskAgain: perm.canAskAgain !== false,
    exactAlarm,
  };
}

/** শিডিউল করার আগে দ্রুত পরীক্ষা (ব্যর্থ হলে false, throw নয়) */
export async function notificationPermissionReady(): Promise<boolean> {
  try {
    const st = await getPermissionState();
    return st.notifications;
  } catch {
    return false;
  }
}

/** অ্যাপের নোটিফিকেশন সেটিংস খোলা (প্রত্যাখ্যানের পরে) */
export async function openNotificationSettings(): Promise<void> {
  try {
    const pkg = await Promise.resolve('com.adnan.dhankhet');
    await Notifications.setNotificationHandler?.({} as never);
    void pkg;
    // expo-notifications-এ সরাসরি app-settings খোলার API নেই; Linking দিয়ে
    const { Linking } = await import('react-native');
    await Linking.openSettings?.();
  } catch {
    // চলবে না হলে নীরব
  }
}
