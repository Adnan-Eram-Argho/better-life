/**
 * app/index.tsx — Home: আজকের ধান ক্ষেত, বিশাল শুরু/বিরতি বাটন, প্রগ্রেস,
 * দানা ও streak, বাস্তব পুরস্কারের লেখা, শেষ ব্যাকআপ।
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Link, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, makeSessionActions } from '../src/storage/store';
import { Field } from '../src/ui/components/Field';
import { BigButton } from '../src/ui/components/BigButton';
import { ProgressRing } from '../src/ui/components/ProgressRing';
import { Banner, Card, IconButton } from '../src/ui/components/common';
import { BnText } from '../src/ui/components/BnText';
import { colors, spacing } from '../src/ui/theme';
import { liveState, todayProgress, runningSession, activeGoalsToday, plantStageFor } from '../src/logic/progress';
import { formatClockBn, formatDurationBn, toBnDigits } from '../src/logic/bn';
import { levelFor, totalGrains } from '../src/logic/grains';
import { requestPermissions } from '../src/notifications/permissions';
import { cancelAllAppNotifications, schedulePlannedAll } from '../src/notifications/scheduler';
import { plannedCheckinChain } from '../src/logic/reminders';
import { MS } from '../src/logic/time';
import { goalMetForToday } from '../src/logic/goalChecks';

export default function Home() {
  const { data, ready, now, tz, todayKey, mutate, refreshReminders, restoredFromBackup } = useStore();
  const insets = useSafeAreaInsets();
  const actions = useMemo(() => makeSessionActions(mutate), [mutate]);
  const [ending, setEnding] = useState(false);

  const live = useMemo(() => (data ? liveState(data, now, tz) : null), [data, now, tz]);
  const progress = useMemo(() => (data ? todayProgress(data, todayKey, tz) : null), [data, todayKey, tz]);
  const goalsToday = useMemo(() => (data ? activeGoalsToday(data, todayKey, tz) : []), [data, todayKey, tz]);
  const grains = useMemo(() => (data ? totalGrains(data.ledger) : 0), [data]);
  const level = levelFor(grains);

  const liveGoal = useMemo(
    () => (data && live?.goalId ? data.goals.find((g) => g.id === live.goalId) ?? null : null),
    [data, live?.goalId]
  );

  // আজকের লাইভ গাছ: চলমান সেশনের গোলের আজকের ক্রেডিট থেকে ধাপ
  const livePlant = useMemo(() => {
    if (!data || !liveGoal || live?.status === 'idle') return null;
    const creditedToday = progress?.goals.find((g) => g.goal.id === liveGoal.id)?.done ?? 0;
    const { stage, progress: p } = plantStageFor(creditedToday + (live?.status === 'running' ? Math.min(live.creditedMs, MS.MIN * 5) : 0), data.settings);
    return { plantType: liveGoal.plantType, growth: stage + p };
  }, [data, liveGoal, live?.status, live?.creditedMs, progress]);

  // চেক-ইন নোটিফিকেশন শিডিউল (সেশন শুরু/চেক-ইনের পর)
  const rescheduleChain = useCallback(async () => {
    if (!data) return;
    try {
      const plan = plannedCheckinChain(data, Date.now(), tz);
      await cancelAllAppNotifications();
      await schedulePlannedAll(plan);
      const morning = await import('../src/logic/reminders').then((m) => m.plannedMorning(data, todayKey, tz));
      const evening = await import('../src/logic/reminders').then((m) => m.plannedEvening(data, todayKey, tz));
      const extra = [morning, evening].filter((x): x is NonNullable<typeof x> => x != null && x.fireAt > Date.now());
      await schedulePlannedAll(extra);
    } catch {
      // পারমিশন না থাকলে চুপচাপ
    }
  }, [data, tz, todayKey]);

  const handleStart = useCallback(
    async (goalId: string) => {
      const perm = await requestPermissions();
      if (!perm.notifications) {
        Alert.alert(
          'নোটিফিকেশন দরকার',
          'চেক-ইন নোটিফিকেশন ছাড়া সেশনের হিসাব হয় না। সেটিংস থেকে অনুমতি দাও।',
          [
            { text: 'পরে', style: 'cancel' },
            { text: 'সেটিংস খোলো', onPress: () => router.push('/settings') },
          ]
        );
      }
      await actions.startSession(goalId);
      await rescheduleChain();
    },
    [actions, rescheduleChain]
  );

  // মূল বাটনের আচরণ: idle→start, running→pause, paused→resume
  const handleMainButton = useCallback(async () => {
    if (!data) return;
    if (live?.status === 'idle') {
      // একটাই TIMER গোল থাকলে সরাসরি শুরু; একাধিক হলে শীট
      const timerGoals = goalsToday.filter((g) => g.type === 'TIMER');
      if (timerGoals.length === 0) {
        Alert.alert('আগে গোল বানাও', 'কাজ শুরু করতে অন্তত একটা সময়-ভিত্তিক গোল লাগবে।', [
          { text: 'গোল বানাও', onPress: () => router.push('/goals') },
          { text: 'বন্ধ করো', style: 'cancel' },
        ]);
        return;
      }
      if (timerGoals.length === 1) {
        await handleStart(timerGoals[0].id);
        return;
      }
      Alert.alert(
        'কোন গোল?',
        'একসাথে একটাই টাইমার চলে।',
        [
          ...timerGoals.slice(0, 6).map((g) => ({
            text: g.title.length > 18 ? `${g.title.slice(0, 18)}…` : g.title,
            onPress: () => {
              void handleStart(g.id);
            },
          })),
          { text: 'বন্ধ', style: 'cancel' as const },
        ]
      );
      return;
    }
    if (live?.status === 'running') {
      await actions.pauseSession();
      await rescheduleChain();
      return;
    }
    if (live?.status === 'paused') {
      await actions.resumeSession();
      await rescheduleChain();
    }
  }, [data, live?.status, goalsToday, handleStart, actions, rescheduleChain]);

  // সেশন শেষ করা (দীর্ঘ চাপা নয় — আলাদা ছোট বাটন)
  const handleEnd = useCallback(async () => {
    if (!data) return;
    const s = runningSession(data);
    if (!s) return;
    setEnding(true);
    try {
      const result = await actions.endSession(s.id, null);
      await cancelAllAppNotifications();
      await refreshReminders();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      const stageName = ['বীজতলা', 'চারা', 'কুশি', 'থোড়', 'শীষ', 'সোনালি ধান'][Math.min(5, result.stage)];
      Alert.alert(
        'সেশন শেষ 🌾',
        `যাচাইকৃত সময়: ${formatDurationBn(result.creditedMs)}\nধান এখন: ${stageName}\nপাওয়া দানা: ${toBnDigits(result.grains)}${result.surprise > 0 ? ` (তার মধ্যে ${toBnDigits(result.surprise)} সারপ্রাইজ!)` : ''}\n\n"কী করলাম" লিখতে চাইলে ইতিহাসে যাও।`,
        [{ text: 'ঠিক আছে' }]
      );
    } finally {
      setEnding(false);
    }
  }, [data, actions, refreshReminders]);

  if (!ready || !data || !live || !progress) {
    return <View style={styles.loadingWrap} />;
  }

  const backupAgeDays = data.settings.lastBackupAt
    ? Math.floor((now - data.settings.lastBackupAt) / MS.DAY)
    : null;

  const mainLabel =
    live.status === 'idle' ? 'কাজ শুরু' : live.status === 'running' ? 'বিরতি' : 'আবার শুরু';
  const mainKind = live.status === 'idle' ? 'start' : live.status === 'running' ? 'pause' : 'resume';
  const sublabel =
    live.status === 'running'
      ? liveGoal ? liveGoal.title : undefined
      : live.status === 'paused'
        ? 'বিরতিতে — ঘড়ি থেমে আছে'
        : goalsToday.some((g) => g.type === 'TIMER')
          ? undefined
          : undefined;

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* উপরের সারি: দানা, streak, লেভেল */}
        <View style={styles.topRow}>
          <View style={styles.stat}>
            <BnText variant="label" color={colors.creamDim}>
              সোনালি দানা
            </BnText>
            <BnText variant="h3" weight="bold" color={colors.gold}>
              ✦ {toBnDigits(grains)}
            </BnText>
            <BnText variant="label" color={colors.creamDim}>
              {level.title}
            </BnText>
          </View>
          <View style={styles.stat}>
            <BnText variant="label" color={colors.creamDim}>
              Streak
            </BnText>
            <BnText variant="h3" weight="bold" color={colors.cream}>
              🔥 {toBnDigits(data.streak.current)} দিন
            </BnText>
            <BnText variant="label" color={colors.creamDim}>
              সেরা: {toBnDigits(data.streak.best)}
            </BnText>
          </View>
          <View style={styles.navBtns}>
            <Link href="/history" asChild>
              <IconButton label="ইতিহাস" onPress={() => undefined} size={46} />
            </Link>
            <Link href="/settings" asChild>
              <IconButton label="সেটিংস" onPress={() => undefined} size={46} />
            </Link>
          </View>
        </View>

        {restoredFromBackup && (
          <Banner
            text="স্টোরেজে সমস্যা হয়েছিল, ব্যাকআপ কপি থেকে ডেটা ফিরিয়ে আনা হয়েছে।"
            kind="warn"
          />
        )}

        {/* ক্ষেত */}
        <Field
          now={now}
          tz={tz}
          field={data.field}
          livePlant={livePlant}
          lowAnimation={data.settings.lowAnimation}
          height={280}
        />

        {/* লাইভ টাইমার */}
        {live.status !== 'idle' && (
          <View style={styles.timerRow}>
            <BnText variant="timer" weight="bold" color={colors.cream}>
              {formatClockBn(live.elapsedMs)}
            </BnText>
            <BnText variant="bodyS" color={colors.creamDim}>
              যাচাইকৃত: {formatDurationBn(live.creditedMs)}
              {live.status === 'expired' ? ' — চেক-ইন মিস, শেষ করে নতুন শুরু করো' : ''}
            </BnText>
          </View>
        )}

        {/* মূল বাটন + শেষ বাটন */}
        <View style={styles.buttonRow}>
          <BigButton
            label={mainLabel}
            sublabel={sublabel}
            kind={mainKind}
            lowAnimation={data.settings.lowAnimation}
            onPress={handleMainButton}
          />
          {live.status !== 'idle' && (
            <IconButton label="শেষ" onPress={handleEnd} size={52} />
          )}
        </View>

        {/* আজকের প্রগ্রেস */}
        <View style={styles.progressRow}>
          <ProgressRing
            progress={progress.timerTargetMs > 0 ? progress.timerDoneMs / progress.timerTargetMs : 0}
            label={formatDurationBn(progress.timerDoneMs)}
            sublabel={progress.timerTargetMs > 0 ? `লক্ষ্য ${formatDurationBn(progress.timerTargetMs)}` : 'কোনো টাইমার গোল নেই'}
          />
          <View style={styles.goalList}>
            {progress.goals.length === 0 && (
              <BnText variant="bodyS" color={colors.creamDim}>
                এখনো কোনো গোল নেই।
              </BnText>
            )}
            {progress.goals.map((g) => (
              <View key={g.goal.id} style={styles.goalRow}>
                <BnText variant="bodyS" color={g.met ? colors.gold : colors.cream} style={{ flex: 1 }}>
                  {g.met ? '✓ ' : '○ '}
                  {g.goal.title}
                </BnText>
                <BnText variant="bodyS" color={colors.creamDim}>
                  {g.goal.type === 'TIMER'
                    ? `${toBnDigits(Math.floor(g.done / MS.MIN))}/${toBnDigits(g.goal.target)} মি`
                    : `${toBnDigits(g.done)}/${toBnDigits(g.goal.target)}`}
                </BnText>
              </View>
            ))}
            {goalsToday.length > 0 && (
              <Link href="/goals" style={styles.manageLink}>
                <BnText variant="bodyS" color={colors.gold}>
                  গোল সাজাও →
                </BnText>
              </Link>
            )}
          </View>
        </View>

        {/* বাস্তব পুরস্কার */}
        {data.settings.rewardsText.length > 0 && (
          <Card style={styles.rewardCard}>
            <BnText variant="label" color={colors.creamDim}>
              বাস্তব পুরস্কার
            </BnText>
            <BnText variant="body" color={colors.cream}>
              {data.settings.rewardsText}
            </BnText>
          </Card>
        )}

        {/* ব্যাকআপ রিমাইন্ডার */}
        {backupAgeDays != null && backupAgeDays >= 7 && (
          <Banner
            text={`শেষ ব্যাকআপ ${toBnDigits(backupAgeDays)} দিন আগে। সেটিংস থেকে ব্যাকআপ নাও।`}
            kind="warn"
            actionLabel="সেটিংস"
            onAction={() => router.push('/settings')}
          />
        )}

        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#16211C' },
  loadingWrap: { flex: 1, backgroundColor: '#16211C' },
  scroll: { paddingHorizontal: spacing.lg, gap: 14, paddingBottom: 8 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stat: { alignItems: 'flex-start', gap: 0 },
  navBtns: { flexDirection: 'row', gap: 8 },
  timerRow: { alignItems: 'center', marginTop: -6 },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  goalList: { flex: 1, gap: 4 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  manageLink: { marginTop: 4 },
  rewardCard: { marginBottom: 4 },
});
