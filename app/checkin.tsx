/**
 * app/checkin.tsx — চেক-ইন স্ক্রিন: নোটিফিকেশন ট্যাপ করে খোলে।
 * "হ্যাঁ, কাজ করছি" চাপলে timestamp লগ হয় এবং বাকি নোটিফিকেশন
 * আবার শিডিউল হয়। ফিরে এসে অতিবাহিত ≠ ক্রেডিট হলে সংশোধনের প্রস্তাব।
 */

import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, makeSessionActions } from '../src/storage/store';
import { BigButton } from '../src/ui/components/BigButton';
import { Banner, Card } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { colors, spacing } from '../src/ui/theme';
import { formatDurationBn, toBnDigits } from '../src/logic/bn';
import { runningSession, liveState } from '../src/logic/progress';
import { sessionElapsedMs, reconcileSession } from '../src/logic/session';
import { cancelAllAppNotifications, schedulePlannedAll } from '../src/notifications/scheduler';
import { plannedCheckinChain } from '../src/logic/reminders';

export default function CheckInScreen() {
  const { data, now, tz, mutate } = useStore();
  const insets = useSafeAreaInsets();
  const actions = useMemo(() => makeSessionActions(mutate), [mutate]);
  const params = useLocalSearchParams<{ session?: string }>();
  const [manualMinutes, setManualMinutes] = useState('');
  const [busy, setBusy] = useState(false);

  const session = useMemo(() => {
    if (!data) return null;
    const byId = params.session ? data.sessions.find((s) => s.id === params.session) : null;
    return byId ?? runningSession(data);
  }, [data, params.session]);

  const rec = useMemo(
    () => (data && session ? reconcileSession(session, now, data.settings) : null),
    [data, session, now]
  );

  if (!data || !session) {
    return (
      <View style={[styles.wrap, { paddingTop: insets.top + 20, paddingHorizontal: spacing.lg }]}>
        <Card>
          <BnText variant="body" color={colors.cream}>
            এখন কোনো চলমান সেশন নেই। হয়তো আগেই শেষ করেছো — সব ঠিক আছে।
          </BnText>
        </Card>
        <View style={{ height: 16 }} />
        <BigButton label="ফিরে যাই" kind="start" onPress={() => router.back()} />
      </View>
    );
  }

  const elapsed = sessionElapsedMs(session, now);
  const credited = rec?.creditedMs ?? 0;
  const gap = elapsed - credited;

  const rescheduleChain = async () => {
    try {
      await cancelAllAppNotifications();
      const plan = plannedCheckinChain(
        // সর্বশেষ ডেটা দিয়ে প্ল্যান — mutate-এর পরে ডেটা বদলে গেছে
        { ...data, sessions: data.sessions.map((s) => (s.id === session.id ? { ...s, lastCheckInAt: Date.now(), checkinLog: [...(s.checkinLog ?? []), Date.now()] } : s)) },
        Date.now(),
        tz
      );
      await schedulePlannedAll(plan);
    } catch {
      // নীরব
    }
  };

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await actions.confirmCheckIn(session.id);
      await rescheduleChain();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } finally {
      setBusy(false);
    }
  };

  const handleAdjust = async () => {
    const mins = Number(manualMinutes.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(mins) || mins < 0) {
      Alert.alert('সংখ্যা লিখো', 'কত মিনিট কাজ করেছিলে সেটা সংখ্যায় লিখো।');
      return;
    }
    setBusy(true);
    try {
      await actions.adjustSessionManually(session.id, mins);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert('সংশোধন হয়েছে', `ম্যানুয়াল সময়: ${toBnDigits(mins)} মিনিট (অতিবাহিত সময়ের বেশি নয়)। ম্যানুয়াল সময়ের দানা অর্ধেক হিসেবে গোনা হবে।`);
      router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.content}>
        <BnText variant="h1" weight="bold" color={colors.cream} align="center">
          ধান কেমন আছে?
        </BnText>
        <BnText variant="body" color={colors.creamDim} align="center">
          {rec?.status === 'expired'
            ? 'শেষ চেক-ইনের পর অনেকক্ষণ কেটে গেছে। নিচে সত্যি কথাটা বলে দাও।'
            : 'এখনো কাজ করছো?'}
        </BnText>

        <Card style={styles.gapCard}>
          <BnText variant="label" color={colors.creamDim}>
            অতিবাহিত
          </BnText>
          <BnText variant="h2" weight="bold" color={colors.cream}>
            {formatDurationBn(elapsed)}
          </BnText>
          <View style={{ height: 8 }} />
          <BnText variant="label" color={colors.creamDim}>
            যাচাইকৃত (দানা এই হিসাবে)
          </BnText>
          <BnText variant="h2" weight="bold" color={colors.gold}>
            {formatDurationBn(credited)}
          </BnText>
          {gap > 60_000 && (
            <View style={{ marginTop: 10 }}>
              <Banner
                text={`ফিরে এসেছো। আসলে কতক্ষণ কাজ করেছিলে? অতিবাহিত ${formatDurationBn(elapsed)}-এর মধ্যে সংখ্যা দাও।`}
                kind="warn"
              />
            </View>
          )}
        </Card>

        <BigButton
          label="হ্যাঁ, কাজ করছি"
          sublabel="ট্যাপ করলেই এই মুহূর্ত পর্যন্ত যাচাই হয়ে যাবে"
          kind="resume"
          disabled={busy}
          onPress={handleConfirm}
        />

        {gap > 60_000 && (
          <Card style={styles.manualCard}>
            <BnText variant="bodyS" color={colors.creamDim}>
              আসল সময় কম হলে লিখে দাও (মিনিটে, যেমন ৪০)। ম্যানুয়াল সময়ের দানা অর্ধেক।
            </BnText>
            <TextInput
              style={styles.input}
              value={manualMinutes}
              onChangeText={setManualMinutes}
              placeholder="মিনিট"
              placeholderTextColor={colors.whiteA35}
              keyboardType="number-pad"
              accessibilityLabel="আসল সময় মিনিটে"
            />
            <BigButton label="এই সময়ই ধরো" kind="pause" onPress={handleAdjust} disabled={busy} />
          </Card>
        )}

        <BnText variant="label" color={colors.whiteA35} align="center" style={{ marginTop: 12 }}>
          সত্‌কথা বললে ক্ষেত সুন্দর হয় — শুধু ট্যাপ করে ফোন ফেলে রাখলে বাড়তি সময় পাওয়া যায় না।
        </BnText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#16211C' },
  content: { flex: 1, paddingHorizontal: spacing.lg, gap: 14 },
  gapCard: { marginTop: 8 },
  manualCard: { gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.whiteA20,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: colors.cream,
    fontSize: 17,
    fontFamily: 'HindSiliguri__Regular',
  },
});
