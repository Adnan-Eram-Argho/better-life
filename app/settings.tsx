/**
 * app/settings.tsx — সেটিংস: দিনের শুরু, চেক-ইন সময়, অনুগ্রহ, কাজের দিন,
 * রিমাইন্ডার, পুরস্কারের লেখা, কম অ্যানিমেশন, নোটিফিকেশন পরীক্ষা,
 * ব্যাকআপ/রিস্টোর, ব্যাটারি নির্দেশনা।
 */

import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../src/storage/store';
import { Banner, Card, Chip, IconButton, Stepper } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { colors, spacing } from '../src/ui/theme';
import { formatTimeBn, toBnDigits } from '../src/logic/bn';
import { MS } from '../src/logic/time';
import { exportBackup, readBackupFile } from '../src/storage/backup';
import { getPermissionState, requestPermissions, openNotificationSettings } from '../src/notifications/permissions';
import { schedulePlanned } from '../src/notifications/scheduler';
import { plannedTest } from '../src/logic/reminders';
import { commitImport } from '../src/storage/backup';
import { saveDb } from '../src/storage/db';

const BATTERY_GUIDE = `ব্যাটারি "Unrestricted" করার সাধারণ ধাপ (ব্র্যান্ডভেদে একটু আলাদা):

• স্টক Android: সেটিংস → অ্যাপস → ধান ক্ষেত → ব্যাটারি → Unrestricted
• Xiaomi/MIUI: সেটিংস → অ্যাপস → অ্যাপ ম্যানেজ → ধান ক্ষেত → ব্যাটারি সেভার → কোনো সীমাবদ্ধতা নেই + "অটোস্টার্ট" চালু
• Oppo/Realme/OnePlus (ColorOS): সেটিংস → ব্যাটারি → মোর সেটিংস → অ্যাপ ব্যাটারি ম্যানেজমেন্ট → ধান ক্ষেত → অনুমতি দাও
• Vivo (Funtouch): সেটিংস → ব্যাটারি → হাই পাওয়ার ক্লিনার বন্ধ + অ্যাপের ব্যাকগ্রাউন্ড রান অনুমতি
• Samsung: সেটিংস → ব্যাটারি → ব্যাকগ্রাউন্ড ব্যবহারের সীমা → ধান ক্ষেতকে "Unmonitored"-এ যোগ করো`;

export default function SettingsScreen() {
  const { data, now, tz, mutate, refreshReminders } = useStore();
  const insets = useSafeAreaInsets();
  const [permText, setPermText] = useState<string | null>(null);

  const permState = useMemo(() => getPermissionState(), []);

  if (!data) return <View style={styles.wrap} />;

  const setSetting = async <K extends keyof typeof data.settings>(key: K, value: (typeof data.settings)[K]) => {
    await mutate((d) => ({ ...d, settings: { ...d.settings, [key]: value } }));
    void refreshReminders();
  };

  const testNotification = async () => {
    const st = await requestPermissions();
    if (!st.notifications) {
      setPermText('নোটিফিকেশন পারমিশন নেই। নিচের বাটনে চেপে সেটিংস খুলে অনুমতি দাও।');
      return;
    }
    try {
      await schedulePlanned(plannedTest(Date.now()));
      setPermText('১০ সেকেন্ড পরে একটা নোটিফিকেশন আসবে। এলে বুঝবে সব ঠিক আছে।');
    } catch {
      setPermText('শিডিউল করা গেল না — ব্যাটারি সেটিংস দেখে নাও।');
    }
  };

  const doExport = async () => {
    const res = await exportBackup(data, Date.now());
    if (res.ok) {
      await setSetting('lastBackupAt', Date.now());
    } else {
      Alert.alert('ব্যাকআপ হয়নি', res.error ?? 'অজানা সমস্যা');
    }
  };

  const doImport = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return;
    const uri = picked.assets?.[0]?.uri;
    if (!uri) return;
    const res = await readBackupFile(uri);
    if (!res.ok || !res.data) {
      Alert.alert('ফাইলটা খোলা গেল না', (res.error ?? '') + (res.validationErrors ?? []).join('\n'));
      return;
    }
    Alert.alert(
      'ব্যাকআপ বসাবে?',
      `এই ফাইলে ${toBnDigits(res.data.goals.length)}টা গোল, ${toBnDigits(res.data.sessions.length)}টা সেশন, ${toBnDigits(res.data.ledger.length)}টা দানার হিসাব আছে। এখনকার ডেটা এর জায়গা নেবে (আগেরটার কপি রাখা হয়)।`,
      [
        { text: 'না', style: 'cancel' },
        {
          text: 'হ্যাঁ, বসাও',
          onPress: async () => {
            const c = await commitImport(res.data!, saveDb);
            if (c.ok) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
              Alert.alert('হয়ে গেছে', 'ব্যাকআপ থেকে সব ফিরে এসেছে।');
              router.push('/');
            } else {
              Alert.alert('বসানো যায়নি', c.error ?? '');
            }
          },
        },
      ]
    );
  };

  const s = data.settings;

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <IconButton label="← ফিরে" onPress={() => router.back()} size={44} />
        <BnText variant="h2" weight="bold" color={colors.cream}>
          সেটিংস
        </BnText>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}>
        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            দিনের হিসাব
          </BnText>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              দিনের শুরু (কখন থেকে "আজ" গোনা হবে)
            </BnText>
            <Stepper value={s.dayStartHour} onChange={(v) => void setSetting('dayStartHour', v)} step={1} min={0} max={6} suffix="টা" />
          </View>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              চেক-ইন ব্যবধান
            </BnText>
            <Stepper value={s.checkInMinutes} onChange={(v) => void setSetting('checkInMinutes', v)} step={5} min={10} max={60} suffix="মিনিট" />
          </View>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              অনুগ্রহের সময় (চেক-ইন মিস হলে কতক্ষণ সুযোগ)
            </BnText>
            <Stepper value={s.graceMinutes} onChange={(v) => void setSetting('graceMinutes', v)} step={1} min={2} max={15} suffix="মিনিট" />
          </View>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              সপ্তাহে কাজের দিন
            </BnText>
            <Stepper value={s.workDaysPerWeek} onChange={(v) => void setSetting('workDaysPerWeek', v)} step={1} min={1} max={7} suffix="দিন" />
          </View>
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            রিমাইন্ডার
          </BnText>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              সকালের রিমাইন্ডার ({formatTimeBn(s.morningReminderMin)})
            </BnText>
            <Stepper value={Math.floor(s.morningReminderMin / 30)} onChange={(v) => void setSetting('morningReminderMin', v * 30)} step={1} min={10} max={22} suffix="অর্ধঘণ্টা" />
          </View>
          <View style={styles.row}>
            <BnText variant="body" color={colors.creamDim} style={{ flex: 1 }}>
              রাতের রিমাইন্ডার ({formatTimeBn(s.eveningReminderMin)})
            </BnText>
            <Stepper value={Math.floor(s.eveningReminderMin / 30)} onChange={(v) => void setSetting('eveningReminderMin', Math.min(v * 30, 22 * 60 + 30))} step={1} min={14} max={45} suffix="অর্ধঘণ্টা" />
          </View>
          <BnText variant="label" color={colors.whiteA35}>
            রাত ১১টার পরে কোনো শব্দ-ওয়ালা নোটিফিকেশন যায় না।
          </BnText>
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            পুরস্কার ও অনুভূতি
          </BnText>
          <BnText variant="body" color={colors.creamDim}>
            বাস্তব পুরস্কারের লেখা (Home-এ দেখাবে)
          </BnText>
          <TextInput
            style={styles.input}
            value={s.rewardsText}
            onChangeText={(t) => void setSetting('rewardsText', t)}
            placeholder="যেমন: ১০০ দানায় প্রিয় খাবার"
            placeholderTextColor={colors.whiteA35}
            multiline
          />
          <Chip
            text={s.lowAnimation ? 'কম অ্যানিমেশন: চালু' : 'কম অ্যানিমেশন: বন্ধ'}
            active={s.lowAnimation}
            onPress={() => void setSetting('lowAnimation', !s.lowAnimation)}
          />
          <BnText variant="label" color={colors.whiteA35}>
            পুরনো ফোন বা ব্যাটারি বাঁচাতে "কম অ্যানিমেশন" চালু করো — গাছের দোলা ও জোনাকি বন্ধ থাকে।
          </BnText>
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            নোটিফিকেশন
          </BnText>
          <Chip text="নোটিফিকেশন ঠিকমতো আসছে কি না পরীক্ষা করো" onPress={testNotification} />
          <Chip text="নোটিফিকেশন সেটিংস খোলো" onPress={() => void openNotificationSettings()} />
          {permText && <Banner text={permText} kind={permText.includes('নেই') ? 'warn' : 'success'} />}
          <BnText variant="label" color={colors.whiteA35}>
            {BATTERY_GUIDE}
          </BnText>
        </Card>

        <Card style={styles.card}>
          <BnText variant="h3" weight="semiBold" color={colors.cream}>
            ব্যাকআপ
          </BnText>
          <BnText variant="body" color={colors.creamDim}>
            শেষ ব্যাকআপ:{' '}
            {s.lastBackupAt ? formatDateBnShort(s.lastBackupAt, tz) : 'এখনো হয়নি'}
          </BnText>
          <Chip text="ব্যাকআপ নাও (JSON শেয়ার)" onPress={doExport} />
          <Chip text="ব্যাকআপ থেকে ফেরাও" onPress={doImport} />
          {now - (s.lastBackupAt ?? 0) > 7 * MS.DAY && (
            <Banner text="৭ দিনের বেশি ব্যাকআপ হয়নি — একবার নিয়ে নাও।" kind="warn" />
          )}
        </Card>
      </ScrollView>
    </View>
  );
}

import { TextInput } from 'react-native';

function formatDateBnShort(ts: number, tz: number): string {
  const d = new Date(ts - tz * MS.MIN);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const { toBnDigits: bn } = require('../src/logic/bn') as typeof import('../src/logic/bn');
  return `${bn(day)}/${bn(m)}/${bn(y)}`;
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#16211C' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  scroll: { paddingHorizontal: spacing.lg, gap: 12 },
  card: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.whiteA20,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: colors.cream,
    fontSize: 16,
    fontFamily: 'HindSiliguri__Regular',
    lineHeight: 24,
  },
});
