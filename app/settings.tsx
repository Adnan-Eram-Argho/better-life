/** সেটিংস: দিনের সময়, ডাক, বিরতি, নোটিফিকেশনের অবস্থা, ব্যাকআপ। */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Platform, StyleSheet, Switch, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { deviceTz, useStore } from '../src/storage/store';
import { Button, Card, Chip, Page, Row, Stepper, TimeStepper } from '../src/ui/components/kit';
import { PrayerTimes } from '../src/ui/components/PrayerTimes';
import { StartTimes } from '../src/ui/components/StartTimes';
import { Txt } from '../src/ui/components/Txt';
import { fonts, radius, space, usePalette } from '../src/ui/theme';
import { formatDateBn, formatDurationBn, formatTimestampBn, toBnDigits } from '../src/logic/bn';
import { dayKeyOf, MS } from '../src/logic/time';
import { plannedTest } from '../src/logic/reminders';
import type { PushLevel } from '../src/logic/types';
import { exportBackup, readBackupFile } from '../src/storage/backup';
import {
  getPermissionState,
  openAppSettings,
  openBatterySettings,
  requestExactAlarm,
  requestPermissions,
  type PermissionState,
} from '../src/notifications/permissions';
import { glyphSupported } from '../modules/nothing-glyph';
import { schedulePlanned, scheduleSummary, type ScheduleSummary } from '../src/notifications/scheduler';

const LEVELS: Array<[PushLevel, string, string]> = [
  ['soft', 'হালকা', 'ঠিক সময়ে একবার, আর রাতে একবার।'],
  ['medium', 'মাঝারি', 'না বসলে ১০ আর ৩০ মিনিট পরে আবার ডাকব।'],
  ['strong', 'জোরে', 'না বসা পর্যন্ত বারবার, তারপর ঘণ্টায় একবার, রাত ১০টা পর্যন্ত।'],
];

const minutesBn = (v: number) => `${toBnDigits(v)} মি`;

export default function SettingsScreen() {
  const { data, actions } = useStore();
  const c = usePalette();
  const [perm, setPerm] = useState<PermissionState | null>(null);
  const [summary, setSummary] = useState<ScheduleSummary | null>(null);
  const [testMsg, setTestMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const p = await getPermissionState();
      await actions.resyncNotifications();
      const s = await scheduleSummary();
      setPerm(p);
      setSummary(s);
    } catch {
      // অবস্থা জানা না গেলেও বাকি সেটিংস চলবে
    }
  }, [actions]);

  // সেটিংস বদলালে বা ফোনের সেটিংস থেকে ফিরলে অবস্থা আবার দেখা
  const settings = data?.settings;
  useEffect(() => {
    const t = setTimeout(() => void refresh(), 400);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refresh();
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [refresh, settings]);

  if (!data || !settings) return null;
  const s = settings;
  const set = actions.setSettings;
  const tz = deviceTz();

  const allow = async () => {
    const p = await requestPermissions();
    if (!p.notifications && !p.canAskAgain) openAppSettings();
    await refresh();
  };

  const test = async () => {
    try {
      const p = await requestPermissions();
      if (!p.notifications) {
        setTestMsg('আগে নোটিফিকেশনের অনুমতি দাও।');
        return;
      }
      await schedulePlanned(plannedTest(Date.now()));
      setTestMsg('ফোন লক করে রাখো, ১০ সেকেন্ডে ডাক আসবে।');
    } catch {
      setTestMsg('পরীক্ষা বসানো গেল না। ব্যাটারির সেটিংস দেখে আবার চেষ্টা করো।');
    }
  };

  const backup = async () => {
    const r = await exportBackup(data, Date.now());
    if (r.ok) set({ lastBackupAt: Date.now() });
    else Alert.alert('ব্যাকআপ হয়নি', r.error);
  };

  const restore = async () => {
    // কিছু ফাইল ম্যানেজার JSON-এর ধরন চেনে না, তাই সব ফাইলই দেখাই
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    const uri = picked.canceled ? null : picked.assets[0]?.uri;
    if (!uri) return;
    const r = await readBackupFile(uri);
    const next = r.data;
    if (!r.ok || !next) {
      Alert.alert('ফাইলটা খোলা গেল না', [r.error, ...(r.validationErrors ?? [])].filter(Boolean).join('\n'));
      return;
    }
    Alert.alert(
      'এই ব্যাকআপ বসাবে?',
      `এতে ${toBnDigits(next.goals.length)}টা কাজ আর ${toBnDigits(next.sessions.length)}টা সেশন আছে। এখনকার ডেটার জায়গায় এটা বসবে।`,
      [
        { text: 'না', style: 'cancel' },
        { text: 'বসাও', onPress: () => void actions.replaceAll(next).then(() => Alert.alert('হয়ে গেছে', 'ব্যাকআপ থেকে সব ফিরে এসেছে।')) },
      ]
    );
  };

  const toggle = (value: boolean, onChange: (v: boolean) => void, label: string) => (
    <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ false: c.line, true: c.primary }} thumbColor="#FFFFFF" />
  );

  return (
    <Page title="সেটিংস" back>
      <Card>
        <Row label="দিনে কতক্ষণ">
          <Stepper label="দিনের সময়" value={s.dailyTargetMin ?? 240} onChange={(v) => set({ dailyTargetMin: v })} step={15} min={15} max={720} format={(v) => formatDurationBn(v * MS.MIN)} />
        </Row>
      </Card>

      <Card>
        <Txt kind="heading">কখন ডাকব</Txt>
        <StartTimes value={s.startTimes.length > 0 ? s.startTimes : [s.morningReminderMin]} onChange={(v) => set({ startTimes: v })} />
        <Row label="রাতের শেষ ডাক">
          <TimeStepper label="রাতের ডাক" value={s.eveningReminderMin} min={17 * 60} max={22 * 60 + 45} onChange={(v) => set({ eveningReminderMin: v })} />
        </Row>
      </Card>

      <Card>
        <Txt kind="heading">নামাজের সময়</Txt>
        <Txt kind="small" dim>
          যেটা চালু করবে, সেটার সময়ে প্রতিদিন ডাকব, কাজ চললেও। ওয়াক্ত বদলালে সময়টাও বদলে নিও।
        </Txt>
        <PrayerTimes value={s.prayers} onChange={(prayers) => set({ prayers })} />
      </Card>

      <Card>
        <Txt kind="heading">কতটা জোরে ডাকব</Txt>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {LEVELS.map(([id, label]) => (
            <Chip key={id} label={label} active={s.pushLevel === id} onPress={() => set({ pushLevel: id })} />
          ))}
        </View>
        <Txt kind="small" dim>
          {LEVELS.find(([id]) => id === s.pushLevel)?.[2]} লক্ষ্য পূরণ হলে কাজের ডাক চুপ।
        </Txt>
      </Card>

      <Card tone={perm && !perm.notifications && Platform.OS !== 'web' ? 'gold' : 'plain'}>
        <Txt kind="heading">নোটিফিকেশন</Txt>
        {Platform.OS === 'web' ? (
          <Txt dim>নোটিফিকেশন শুধু ফোনে কাজ করে।</Txt>
        ) : perm && !perm.notifications ? (
          <>
            <Txt>অনুমতি নেই, তাই ডাকতে পারছি না।</Txt>
            <Button label="অনুমতি দাও" onPress={() => void allow()} />
          </>
        ) : (
          <>
            <Txt>
              {summary
                ? `${toBnDigits(summary.count)}টা ডাক বসানো আছে${summary.nextAt ? `। পরেরটা ${formatDateBn(dayKeyOf(summary.nextAt, 0, tz))}, ${formatTimestampBn(summary.nextAt, tz)}` : ''}।`
                : 'দেখছি...'}
            </Txt>
            {perm && !perm.exactAlarm ? <Button label="ঠিক সময়ে বাজার অনুমতি" tone="gold" onPress={() => void requestExactAlarm()} /> : null}
            <Button label="১০ সেকেন্ডে পরীক্ষা করো" icon="bell" tone="quiet" onPress={() => void test()} />
            {testMsg ? <Txt kind="small">{testMsg}</Txt> : null}
            <Button label="ব্যাটারির সেটিংস" tone="quiet" onPress={openBatterySettings} />
            <Txt kind="small" dim>
              তালিকায় Better Life খুঁজে “Unrestricted” বা “Don’t optimize” দাও, তাহলে ফোন ডাক আটকাবে না।
            </Txt>
          </>
        )}
      </Card>

      <Card>
        <Txt kind="heading">কাজের সময়</Txt>
        <Row label="চেক-ইন" hint="কতক্ষণ পরপর জিজ্ঞেস করব">
          <Stepper label="চেক-ইন" value={s.checkInMinutes} onChange={(v) => set({ checkInMinutes: v })} step={5} min={10} max={60} format={minutesBn} />
        </Row>
        <Row label="উত্তর দেওয়ার সময়">
          <Stepper label="উত্তর দেওয়ার সময়" value={s.graceMinutes} onChange={(v) => set({ graceMinutes: v })} step={1} min={2} max={9} format={minutesBn} />
        </Row>
        <Row label="বিরতি">
          <Stepper label="বিরতি" value={s.breakMinutes} onChange={(v) => set({ breakMinutes: v })} step={5} min={5} max={30} format={minutesBn} />
        </Row>
        <Row label="কাজের সময় স্ক্রিন জ্বলা থাকুক">{toggle(s.keepScreenOn, (v) => set({ keepScreenOn: v }), 'স্ক্রিন জ্বালিয়ে রাখা')}</Row>
        {glyphSupported ? (
          <Row label="পেছনের Glyph আলো" hint="কাজ চলার সময় ফোন উপুড় করে রাখলে জ্বলে, অ্যাপের বাইরে থাকলেও">
            {toggle(s.glyphLights, (v) => set({ glyphLights: v }), 'Glyph আলো')}
          </Row>
        ) : null}
      </Card>

      <Card>
        <Txt kind="heading">নিজের জন্য পুরস্কার</Txt>
        <TextInput
          value={s.rewardsText}
          onChangeText={(t) => set({ rewardsText: t })}
          placeholder="যেমন: ১০০ মাছ হলে প্রিয় খাবার"
          placeholderTextColor={c.sub}
          multiline
          accessibilityLabel="পুরস্কার"
          style={[styles.input, { backgroundColor: c.sunken, color: c.ink }]}
        />
      </Card>

      <Card>
        <Txt kind="heading">অন্যান্য</Txt>
        <Row label="সপ্তাহে কাজের দিন">
          <Stepper label="কাজের দিন" value={s.workDaysPerWeek} onChange={(v) => set({ workDaysPerWeek: v })} step={1} min={1} max={7} format={(v) => `${toBnDigits(v)} দিন`} />
        </Row>
        <Row label="নতুন দিন শুরু" hint="এর আগের কাজ আগের দিনে যায়">
          <Stepper label="দিনের শুরু" value={s.dayStartHour} onChange={(v) => set({ dayStartHour: v })} step={1} min={0} max={6} format={(v) => (v === 0 ? 'রাত ১২টা' : `রাত ${toBnDigits(v)}টা`)} />
        </Row>
        <Row label="কম অ্যানিমেশন" hint="ব্যাটারি বাঁচায়">
          {toggle(s.lowAnimation, (v) => set({ lowAnimation: v }), 'কম অ্যানিমেশন')}
        </Row>
      </Card>

      <Card>
        <Txt kind="heading">ব্যাকআপ</Txt>
        <Txt kind="small" dim>
          সবকিছু শুধু এই ফোনেই থাকে। {s.lastBackupAt ? `শেষ ব্যাকআপ ${formatDateBn(dayKeyOf(s.lastBackupAt, 0, tz))}।` : 'এখনো ব্যাকআপ নেওয়া হয়নি।'}
        </Txt>
        <Button label="ব্যাকআপ নাও" icon="share" tone="quiet" onPress={() => void backup()} />
        <Button label="ব্যাকআপ থেকে ফেরাও" tone="quiet" onPress={() => void restore()} />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 12, fontFamily: fonts.body, fontSize: 16, lineHeight: 25 },
});
